import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CompanyProfile,
  ComplianceItem,
  DashboardSnapshot,
  Language,
  NavRoute,
  PartRequestStatus,
  PaymentItem,
  Personnel,
  Shipment,
  ShipmentStatus,
  SparePart,
  TaxSgkItem,
  Vehicle,
} from './types';
import { LanguageContext, translations } from './i18n/translations';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { DashboardView } from './views/DashboardView';
import { TransportView } from './views/TransportView';
import { PaymentsView } from './views/PaymentsView';
import { PersonnelView } from './views/PersonnelView';
import { InsuranceView } from './views/InsuranceView';
import { TaxSgkView } from './views/TaxSgkView';
import { PartsView } from './views/PartsView';
import { SettingsView } from './views/SettingsView';
import { SlideOver } from './components/common/SlideOver';
import { Modal } from './components/common/Modal';
import { StatusBadge } from './components/common/StatusBadge';
import { CheckCircle2, Lock, Trash2 } from 'lucide-react';

export function App() {
  const [lang, setLang] = useState<Language>('tr');
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [warningDaysDraft, setWarningDaysDraft] = useState(15);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('saved');

  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [newShipmentOpen, setNewShipmentOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [newOrigin, setNewOrigin] = useState('Sakarya');
  const [newDest, setNewDest] = useState('Bursa OSB');
  const [newCargo, setNewCargo] = useState('Otomotiv Yedek Parça');
  const [newWeight, setNewWeight] = useState(18.5);
  const [newPlate, setNewPlate] = useState('54 ASV 041');

  const shipmentSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const t = translations[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const apiRequest = useCallback(async (url: string, init?: RequestInit) => {
    const isMutation = init?.method && init.method !== 'GET';
    if (isMutation) setSaveState('saving');
    const res = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
    if (res.status === 401) {
      setSnapshot(null);
      window.location.replace('/');
      return null;
    }
    if (!res.ok) {
      if (isMutation) setSaveState('idle');
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (isMutation) setSaveState('saved');
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = (await apiRequest('/api/dashboard')) as DashboardSnapshot | null;
        if (!active || !data) return;
        setSnapshot(data);
        setWarningDaysDraft(data.warningDaysThreshold);
        if (data.vehicles[0]) {
          setNewPlate(data.vehicles[0].plate);
        }
      } catch {
        window.location.replace('/');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiRequest]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } finally {
      setSnapshot(null);
      window.location.replace('/');
    }
  };

  const complianceWarningCount = useMemo(() => {
    if (!snapshot) return 0;
    return snapshot.compliance.filter((c) => c.daysRemaining <= snapshot.warningDaysThreshold)
      .length;
  }, [snapshot]);

  const taxPendingCount = useMemo(() => {
    if (!snapshot) return 0;
    return snapshot.taxSgk.filter((x) => x.status !== 'paid').length;
  }, [snapshot]);

  const lowStockCount = useMemo(() => {
    if (!snapshot) return 0;
    return snapshot.parts.filter((p) => p.stock <= p.minStock).length;
  }, [snapshot]);

  // --- Shipments ---
  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = await apiRequest('/api/shipments', {
      method: 'POST',
      body: JSON.stringify({
        plate: newPlate,
        origin: newOrigin,
        destination: newDest,
        cargo: newCargo,
        weightTons: newWeight,
      }),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      setNewShipmentOpen(false);
      notify(
        lang === 'tr'
          ? `Yeni sefer ${data.shipment.id} kaydedildi.`
          : `New trip ${data.shipment.id} saved.`
      );
    }
  };

  const handleEditShipmentField = (patch: Partial<Shipment>) => {
    if (!selectedShipment) return;
    const next = { ...selectedShipment, ...patch };
    setSelectedShipment(next);
    setSaveState('saving');

    if (shipmentSaveTimer.current) clearTimeout(shipmentSaveTimer.current);
    shipmentSaveTimer.current = setTimeout(async () => {
      const data = await apiRequest(`/api/shipments/${encodeURIComponent(next.id)}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      if (data?.snapshot) setSnapshot(data.snapshot);
    }, 450);
  };

  const handleUpdateShipmentStatus = async (id: string, status: ShipmentStatus) => {
    const data = await apiRequest(`/api/shipments/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      if (data.shipment) setSelectedShipment(data.shipment);
      notify(lang === 'tr' ? 'Sefer durumu kaydedildi.' : 'Shipment status saved.');
    }
  };

  const handleDeleteShipment = async (id: string) => {
    const data = await apiRequest(`/api/shipments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      setSelectedShipment(null);
      notify(lang === 'tr' ? 'Sefer kaydı silindi.' : 'Shipment deleted.');
    }
  };

  // --- Vehicles ---
  const handleCreateVehicle = async (payload: Omit<Vehicle, 'id'>) => {
    const data = await apiRequest('/api/vehicles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Yeni araç kaydedildi.' : 'Vehicle saved.');
    }
  };

  const handleUpdateVehicle = async (id: string, patch: Partial<Vehicle>) => {
    const data = await apiRequest(`/api/vehicles/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Araç bilgileri güncellendi.' : 'Vehicle updated.');
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    const data = await apiRequest(`/api/vehicles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Araç kaydı silindi.' : 'Vehicle deleted.');
    }
  };

  // --- Payments ---
  const handleMarkPaymentPaid = async (id: string) => {
    const data = await apiRequest(`/api/payments/${encodeURIComponent(id)}/pay`, {
      method: 'POST',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Ödeme kaydı güncellendi.' : 'Invoice marked as paid.');
    }
  };

  const handleCreatePayment = async (payload: Omit<PaymentItem, 'id'>) => {
    const data = await apiRequest('/api/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Yeni finans kaydı eklendi.' : 'Payment record added.');
    }
  };

  const handleUpdatePayment = async (id: string, patch: Partial<PaymentItem>) => {
    const data = await apiRequest(`/api/payments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Finans kaydı güncellendi.' : 'Payment record updated.');
    }
  };

  const handleDeletePayment = async (id: string) => {
    const data = await apiRequest(`/api/payments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Finans kaydı silindi.' : 'Payment record deleted.');
    }
  };

  // --- Personnel ---
  const handleCreatePersonnel = async (payload: Omit<Personnel, 'id'>) => {
    const data = await apiRequest('/api/personnel', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Personel kaydedildi.' : 'Personnel added.');
    }
  };

  const handleUpdatePersonnel = async (id: string, patch: Partial<Personnel>) => {
    const data = await apiRequest(`/api/personnel/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Personel bilgileri güncellendi.' : 'Personnel updated.');
    }
  };

  const handleDeletePersonnel = async (id: string) => {
    const data = await apiRequest(`/api/personnel/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Personel kaydı silindi.' : 'Personnel deleted.');
    }
  };

  // --- Compliance ---
  const handleToggleRenewal = async (id: string) => {
    const data = await apiRequest(`/api/compliance/${encodeURIComponent(id)}/toggle-renewal`, {
      method: 'POST',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Yenileme planı güncellendi.' : 'Renewal schedule updated.');
    }
  };

  const handleCreateCompliance = async (payload: Omit<ComplianceItem, 'id'>) => {
    const data = await apiRequest('/api/compliance', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Evrak / poliçe eklendi.' : 'Compliance record added.');
    }
  };

  const handleUpdateCompliance = async (id: string, patch: Partial<ComplianceItem>) => {
    const data = await apiRequest(`/api/compliance/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Evrak / poliçe güncellendi.' : 'Compliance record updated.');
    }
  };

  const handleDeleteCompliance = async (id: string) => {
    const data = await apiRequest(`/api/compliance/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Evrak / poliçe silindi.' : 'Compliance record deleted.');
    }
  };

  // --- Tax / SGK ---
  const handleCycleTaxStatus = async (id: string) => {
    const data = await apiRequest(`/api/tax-sgk/${encodeURIComponent(id)}/advance`, {
      method: 'POST',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Beyanname durumu ilerletildi.' : 'Tax filing stage advanced.');
    }
  };

  const handleCreateTaxSgk = async (payload: Omit<TaxSgkItem, 'id'>) => {
    const data = await apiRequest('/api/tax-sgk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Beyanname eklendi.' : 'Tax record added.');
    }
  };

  const handleUpdateTaxSgk = async (id: string, patch: Partial<TaxSgkItem>) => {
    const data = await apiRequest(`/api/tax-sgk/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Beyanname güncellendi.' : 'Tax record updated.');
    }
  };

  const handleDeleteTaxSgk = async (id: string) => {
    const data = await apiRequest(`/api/tax-sgk/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Beyanname silindi.' : 'Tax record deleted.');
    }
  };

  // --- Parts & Workshop ---
  const handleAdjustStock = async (id: string, delta: number) => {
    const data = await apiRequest(`/api/parts/${encodeURIComponent(id)}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
    }
  };

  const handleCreatePart = async (payload: Omit<SparePart, 'id'>) => {
    const data = await apiRequest('/api/parts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'DAF parça stoka eklendi.' : 'Spare part added.');
    }
  };

  const handleUpdatePart = async (id: string, patch: Partial<SparePart>) => {
    const data = await apiRequest(`/api/parts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Parça bilgisi güncellendi.' : 'Spare part updated.');
    }
  };

  const handleDeletePart = async (id: string) => {
    const data = await apiRequest(`/api/parts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'Parça kaydı silindi.' : 'Spare part deleted.');
    }
  };

  const handleIssuePart = async (sku: string, plate: string, qty: number, mechanic: string) => {
    const data = await apiRequest('/api/parts/issue', {
      method: 'POST',
      body: JSON.stringify({ sku, plate, qty, mechanic }),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(
        lang === 'tr'
          ? `${plate} için ${qty} adet ${sku} çıkışı yapıldı.`
          : `Issued ${qty}x ${sku} for ${plate}.`
      );
    }
  };

  const handleUpdatePartRequestStatus = async (id: string, status: PartRequestStatus) => {
    const data = await apiRequest(`/api/part-requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'İş emri durumu güncellendi.' : 'Ticket status updated.');
    }
  };

  const handleDeletePartRequest = async (id: string) => {
    const data = await apiRequest(`/api/part-requests/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      notify(lang === 'tr' ? 'İş emri silindi.' : 'Ticket deleted.');
    }
  };

  // --- Settings & Profile (Auto-Save) ---
  const handleSaveProfile = (patch: Partial<CompanyProfile>) => {
    if (!snapshot) return;
    setSnapshot({
      ...snapshot,
      companyProfile: { ...snapshot.companyProfile, ...patch },
    });
    setSaveState('saving');
    if (profileSaveTimer.current) clearTimeout(profileSaveTimer.current);
    profileSaveTimer.current = setTimeout(async () => {
      const data = await apiRequest('/api/company-profile', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      if (data?.snapshot) setSnapshot(data.snapshot);
    }, 400);
  };

  const handleSaveWarningDays = async (days: number) => {
    const data = await apiRequest('/api/settings/warning-days', {
      method: 'PUT',
      body: JSON.stringify({ days }),
    });
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      setWarningDaysDraft(data.warningDaysThreshold);
    }
  };

  if (loading || !snapshot) {
    return (
      <div className="min-h-screen bg-[#071633] flex flex-col items-center justify-center text-white p-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 animate-pulse">
          <Lock className="w-5 h-5 text-slate-200" />
        </div>
        <p className="text-xs font-medium text-slate-300">{t.loadingPortal}</p>
      </div>
    );
  }

  const managerRole =
    lang === 'tr' ? snapshot.companyProfile.managerRoleTr : snapshot.companyProfile.managerRoleEn;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      <div className="min-h-screen flex bg-[#F1F5F9] text-slate-900">
        <Sidebar
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          complianceWarningCount={complianceWarningCount}
          taxPendingCount={taxPendingCount}
          lowStockCount={lowStockCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onLogout={handleLogout}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <TopBar
            activeRoute={activeRoute}
            onNavigate={setActiveRoute}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            alerts={snapshot.alerts}
            shipments={snapshot.shipments}
            vehicles={snapshot.vehicles}
            parts={snapshot.parts}
            managerName={snapshot.companyProfile.managerName}
            managerRole={managerRole}
            saveState={saveState}
            lastSavedAt={snapshot.lastSavedAt}
            onLogout={handleLogout}
          />

          <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
            {activeRoute === 'dashboard' && (
              <DashboardView
                shipments={snapshot.shipments}
                vehicles={snapshot.vehicles}
                parts={snapshot.parts}
                partRequests={snapshot.partRequests}
                payments={snapshot.payments}
                compliance={snapshot.compliance}
                alerts={snapshot.alerts}
                monthlyPerf={snapshot.monthlyPerformance}
                schedule={snapshot.schedule}
                onNavigate={setActiveRoute}
                onSelectShipment={setSelectedShipment}
                onOpenNewShipment={() => setNewShipmentOpen(true)}
              />
            )}

            {(activeRoute === 'transport-shipments' ||
              activeRoute === 'transport-fleet' ||
              activeRoute === 'transport-routes') && (
              <TransportView
                activeSubRoute={activeRoute}
                onNavigate={setActiveRoute}
                shipments={snapshot.shipments}
                vehicles={snapshot.vehicles}
                corridors={snapshot.corridors}
                onSelectShipment={setSelectedShipment}
                onOpenNewShipment={() => setNewShipmentOpen(true)}
                onCreateVehicle={handleCreateVehicle}
                onUpdateVehicle={handleUpdateVehicle}
                onDeleteVehicle={handleDeleteVehicle}
              />
            )}

            {activeRoute === 'payments' && (
              <PaymentsView
                payments={snapshot.payments}
                monthlyPerf={snapshot.monthlyPerformance}
                onMarkPaid={handleMarkPaymentPaid}
                onCreatePayment={handleCreatePayment}
                onUpdatePayment={handleUpdatePayment}
                onDeletePayment={handleDeletePayment}
              />
            )}

            {activeRoute === 'personnel' && (
              <PersonnelView
                personnel={snapshot.personnel}
                onCreatePersonnel={handleCreatePersonnel}
                onUpdatePersonnel={handleUpdatePersonnel}
                onDeletePersonnel={handleDeletePersonnel}
              />
            )}

            {activeRoute === 'insurance' && (
              <InsuranceView
                items={snapshot.compliance}
                warningDaysThreshold={snapshot.warningDaysThreshold}
                onToggleRenewal={handleToggleRenewal}
                onCreateCompliance={handleCreateCompliance}
                onUpdateCompliance={handleUpdateCompliance}
                onDeleteCompliance={handleDeleteCompliance}
              />
            )}

            {activeRoute === 'tax-sgk' && (
              <TaxSgkView
                items={snapshot.taxSgk}
                onCycleStatus={handleCycleTaxStatus}
                onCreateTaxSgk={handleCreateTaxSgk}
                onUpdateTaxSgk={handleUpdateTaxSgk}
                onDeleteTaxSgk={handleDeleteTaxSgk}
              />
            )}

            {(activeRoute === 'parts-filters' ||
              activeRoute === 'parts-mechanical' ||
              activeRoute === 'parts-requests') && (
              <PartsView
                activeSubRoute={activeRoute}
                onNavigate={setActiveRoute}
                parts={snapshot.parts}
                requests={snapshot.partRequests}
                vehicles={snapshot.vehicles}
                onAdjustStock={handleAdjustStock}
                onIssuePart={handleIssuePart}
                onCreatePart={handleCreatePart}
                onUpdatePart={handleUpdatePart}
                onDeletePart={handleDeletePart}
                onUpdatePartRequestStatus={handleUpdatePartRequestStatus}
                onDeletePartRequest={handleDeletePartRequest}
              />
            )}

            {activeRoute === 'settings' && (
              <SettingsView
                snapshot={snapshot}
                warningDaysThreshold={warningDaysDraft}
                onChangeWarningDays={setWarningDaysDraft}
                onSaveWarningDays={handleSaveWarningDays}
                onSaveProfile={handleSaveProfile}
              />
            )}
          </main>
        </div>

        {/* Editable Shipment Detail SlideOver (Auto-Saves) */}
        <SlideOver
          open={Boolean(selectedShipment)}
          onClose={() => setSelectedShipment(null)}
          title={selectedShipment ? `${selectedShipment.id} · ${selectedShipment.plate}` : ''}
          subtitle={
            selectedShipment ? `${selectedShipment.origin} → ${selectedShipment.destination}` : ''
          }
        >
          {selectedShipment && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-semibold text-slate-600">{t.tables.status}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">
                    {saveState === 'saving' ? t.saving : t.autoSaved}
                  </span>
                  <StatusBadge status={selectedShipment.status} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Plaka</label>
                  <input
                    type="text"
                    value={selectedShipment.plate}
                    onChange={(e) => handleEditShipmentField({ plate: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">
                    {t.categories.driver}
                  </label>
                  <input
                    type="text"
                    value={selectedShipment.driverName}
                    onChange={(e) => handleEditShipmentField({ driverName: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">
                    {lang === 'tr' ? 'Çıkış' : 'Origin'}
                  </label>
                  <input
                    type="text"
                    value={selectedShipment.origin}
                    onChange={(e) => handleEditShipmentField({ origin: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">
                    {lang === 'tr' ? 'Varış' : 'Destination'}
                  </label>
                  <input
                    type="text"
                    value={selectedShipment.destination}
                    onChange={(e) => handleEditShipmentField({ destination: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">{t.tables.cargo}</label>
                  <input
                    type="text"
                    value={selectedShipment.cargo}
                    onChange={(e) => handleEditShipmentField({ cargo: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">
                    {t.tables.amount} (₺)
                  </label>
                  <input
                    type="number"
                    value={selectedShipment.freightAmountTry}
                    onChange={(e) =>
                      handleEditShipmentField({ freightAmountTry: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">
                    {t.tables.progress} (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={selectedShipment.progressPct}
                    onChange={(e) =>
                      handleEditShipmentField({ progressPct: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">{t.tables.eta}</label>
                  <input
                    type="text"
                    value={selectedShipment.eta}
                    onChange={(e) => handleEditShipmentField({ eta: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">
                  {lang === 'tr' ? 'Operasyon Notu' : 'Dispatch Notes'}
                </label>
                <textarea
                  rows={3}
                  value={selectedShipment.notes}
                  onChange={(e) => handleEditShipmentField({ notes: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 leading-relaxed"
                />
              </div>

              <div>
                <div className="font-bold text-slate-800 mb-2">{t.actions.updateStatus}</div>
                <div className="flex flex-wrap gap-2">
                  {(['loading', 'in_transit', 'customs', 'delayed', 'delivered'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        onClick={() => handleUpdateShipmentStatus(selectedShipment.id, st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          selectedShipment.status === st
                            ? 'bg-[#0B2147] text-white border-[#0B2147]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {t.status[st]}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end">
                <button
                  onClick={() => handleDeleteShipment(selectedShipment.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.delete}
                </button>
              </div>
            </div>
          )}
        </SlideOver>

        {/* New Shipment Modal */}
        <Modal
          open={newShipmentOpen}
          onClose={() => setNewShipmentOpen(false)}
          title={t.dashboard.newShipmentBtn}
        >
          <form onSubmit={handleCreateShipment} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.plate}</label>
              <select
                value={newPlate}
                onChange={(e) => setNewPlate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
              >
                {snapshot.vehicles.map((v) => (
                  <option key={v.id} value={v.plate}>
                    {v.plate} · {v.model} ({v.driverName})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'tr' ? 'Çıkış Noktası' : 'Origin'}
                </label>
                <input
                  type="text"
                  value={newOrigin}
                  onChange={(e) => setNewOrigin(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'tr' ? 'Varış Noktası' : 'Destination'}
                </label>
                <input
                  type="text"
                  value={newDest}
                  onChange={(e) => setNewDest(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'tr' ? 'Yük Cinsi' : 'Cargo Type'}
                </label>
                <input
                  type="text"
                  value={newCargo}
                  onChange={(e) => setNewCargo(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'tr' ? 'Tonaj (t)' : 'Weight (tons)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={28}
                  value={newWeight}
                  onChange={(e) => setNewWeight(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewShipmentOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white font-bold"
              >
                {t.actions.save}
              </button>
            </div>
          </form>
        </Modal>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0B2147] text-white px-4 py-3 rounded-xl shadow-xl border border-white/15 flex items-center gap-2.5 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    </LanguageContext.Provider>
  );
}

export default App;
