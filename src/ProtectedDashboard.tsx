import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { db } from './firestoreClient';
import {
  AiConfig,
  CompanyProfile,
  ComplianceItem,
  CustomCategory,
  DashboardSnapshot,
  FirmDirectoryEntry,
  FuelKmLog,
  Language,
  MonthlyVehicleSheet,
  NavRoute,
  PartRequestStatus,
  PaymentItem,
  Personnel,
  Shipment,
  ShipmentStatus,
  SparePart,
  TaxSgkItem,
  TrioConfig,
  Vehicle,
} from './types';
import { LanguageContext, translations } from './i18n/translations';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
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
import { exportFullOperationsWorkbook } from './utils/excel';
import { ImportEntityType } from './utils/excelImport';
import type { DataAnalysisResult } from './utils/aiDataEngine';
import { enrichVehicleTelemetry } from './utils/trioTelemetry';
import {
  authenticateTrio,
  DEFAULT_TRIO_BASE_URL,
  fetchTrioLatestLocations,
  normalizeTrioBaseUrl,
} from './utils/trioApi';
import { CheckCircle2, Lock, Megaphone, Trash2, X } from 'lucide-react';

const TrioTrackingView = lazy(() =>
  import('./views/TrioTrackingView').then((m) => ({ default: m.TrioTrackingView }))
);

const DataHubView = lazy(() =>
  import('./views/DataHubView').then((m) => ({ default: m.DataHubView }))
);

const CustomCategoryView = lazy(() =>
  import('./views/CustomCategoryView').then((m) => ({ default: m.CustomCategoryView }))
);

const MonthlyFleetView = lazy(() =>
  import('./views/MonthlyFleetView').then((m) => ({ default: m.MonthlyFleetView }))
);

const FuelTrackingView = lazy(() =>
  import('./views/FuelTrackingView').then((m) => ({ default: m.FuelTrackingView }))
);

const DEFAULT_TRIO_CONFIG: TrioConfig = {
  mode: 'demo',
  apiBaseUrl: DEFAULT_TRIO_BASE_URL,
  apiKey: '',
  username: '',
  password: '',
  refreshIntervalSec: 30,
  lastSyncAt: new Date().toISOString(),
};

const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  geminiApiKey: '',
  model: 'gemini-3.5-flash-lite',
  fullAuthority: true,
};

export function ProtectedDashboard() {
  const lang: Language = 'tr';
  const setLang = () => {};
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | undefined>(undefined);
  const [fleetImageUrl, setFleetImageUrl] = useState<string | undefined>(undefined);
  const [partsImageUrl, setPartsImageUrl] = useState<string | undefined>(undefined);
  const [warningDaysDraft, setWarningDaysDraft] = useState(15);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('saved');

  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [newShipmentOpen, setNewShipmentOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [newOrigin, setNewOrigin] = useState('');
  const [newDest, setNewDest] = useState('');
  const [newCargo, setNewCargo] = useState('');
  const [newWeight, setNewWeight] = useState(0);
  const [newPlate, setNewPlate] = useState('');
  const [newDriver, setNewDriver] = useState('');
  const [newFreight, setNewFreight] = useState(0);

  const shipmentSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotRef = useRef<DashboardSnapshot | null>(null);

  const t = translations[lang];

  const effectiveT = useMemo(() => {
    const overrides = snapshot?.categoryLabels;
    const sc = snapshot?.siteConfig;
    const dt = sc?.dashboardTitles;
    if (!overrides && !sc) return t;
    return {
      ...t,
      brandName: sc?.brandName || t.brandName,
      portalSubtitle: sc?.portalSubtitle || t.portalSubtitle,
      sidebarFooterTitle: sc?.sidebarFooterTitle || t.sidebarFooterTitle,
      nav: {
        ...t.nav,
        ...(overrides || {}),
      },
      dashboard: {
        ...t.dashboard,
        ...(dt?.transportCardTitle ? { transportCardTitle: dt.transportCardTitle } : {}),
        ...(dt?.transportCardDesc ? { transportCardDesc: dt.transportCardDesc } : {}),
        ...(dt?.partsCardTitle ? { partsCardTitle: dt.partsCardTitle } : {}),
        ...(dt?.partsCardDesc ? { partsCardDesc: dt.partsCardDesc } : {}),
      },
    } as typeof t;
  }, [t, snapshot?.categoryLabels, snapshot?.siteConfig]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = 'ASAV | Operasyon ve Filo Yönetim Paneli';
  }, [lang]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeRoute]);

  useEffect(() => {
    return () => {
      if (shipmentSaveTimer.current) clearTimeout(shipmentSaveTimer.current);
      if (profileSaveTimer.current) clearTimeout(profileSaveTimer.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (warningSaveTimer.current) clearTimeout(warningSaveTimer.current);
    };
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  };

  // Fast initial fetch + real-time Firestore listener (non-destructive error handling)
  useEffect(() => {
    const applySnapshot = (raw: DashboardSnapshot) => {
      const normalizedAiConfig: AiConfig | undefined = raw.aiConfig
        ? {
            ...raw.aiConfig,
            model: 'gemini-3.5-flash-lite',
            fullAuthority: raw.aiConfig.fullAuthority ?? true,
          }
        : undefined;
      const normalized: DashboardSnapshot = {
        ...raw,
        trioConfig: raw.trioConfig || DEFAULT_TRIO_CONFIG,
        aiConfig: normalizedAiConfig,
        vehicles: raw.vehicles.map(enrichVehicleTelemetry),
      };
      snapshotRef.current = normalized;
      setSnapshot(normalized);
      setWarningDaysDraft(normalized.warningDaysThreshold);
      if (normalized.vehicles[0]) {
        setNewPlate((prev) => prev || normalized.vehicles[0].plate);
      }
    };

    getDoc(doc(db, 'portal_state', 'main'))
      .then((snap) => {
        if (snap.exists()) applySnapshot(snap.data() as DashboardSnapshot);
      })
      .catch(() => {});

    const unsub = onSnapshot(
      doc(db, 'portal_state', 'main'),
      (snap) => {
        if (snap.exists()) applySnapshot(snap.data() as DashboardSnapshot);
      },
      () => {
        // Keep current state on transient network hiccup; do not force signOut
      }
    );

    getDoc(doc(db, 'portal_assets', 'images'))
      .then((assetSnap) => {
        if (assetSnap.exists()) {
          const data = assetSnap.data() as {
            logoUrl?: string;
            fleetOpsUrl?: string;
            partsWarehouseUrl?: string;
          };
          setLogoUrl(data.logoUrl);
          setFleetImageUrl(data.fleetOpsUrl);
          setPartsImageUrl(data.partsWarehouseUrl);
        }
      })
      .catch(() => {});

    return () => unsub();
  }, []);

  const persistSnapshot = useCallback(async (next: DashboardSnapshot) => {
    const stamped: DashboardSnapshot = {
      ...next,
      lastSavedAt: new Date().toISOString(),
    };
    snapshotRef.current = stamped;
    setSnapshot(stamped);
    setSaveState('saving');
    try {
      await setDoc(doc(db, 'portal_state', 'main'), stamped);
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    }
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    window.history.replaceState(null, '', '/');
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

  const activeCustomCategory = useMemo(() => {
    if (!snapshot || !activeRoute.startsWith('custom:')) return null;
    const id = activeRoute.slice('custom:'.length);
    return (snapshot.customCategories || []).find((c) => c.id === id) || null;
  }, [snapshot, activeRoute]);

  // --- Shipments CRUD ---
  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const matched = current.vehicles.find(
      (v) => v.plate.toLowerCase() === newPlate.trim().toLowerCase()
    );
    const now = new Date();
    const depTime = `${now.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
    })} · ${now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;
    const created: Shipment = {
      id: `YK-${now.getFullYear()}-${String(current.shipments.length + 1).padStart(4, '0')}`,
      plate: matched ? matched.plate : newPlate.trim().toUpperCase(),
      tractorModel: matched ? matched.model : '',
      driverName: newDriver.trim() || (matched ? matched.driverName : ''),
      origin: newOrigin.trim().slice(0, 80),
      destination: newDest.trim().slice(0, 80),
      cargo: newCargo.trim().slice(0, 120),
      weightTons: Number(newWeight) || 0,
      progressPct: 0,
      eta: '',
      departureTime: depTime,
      status: 'loading',
      distanceKm: 0,
      freightAmountTry: Number(newFreight) || 0,
      notes: '',
    };
    await persistSnapshot({ ...current, shipments: [created, ...current.shipments] });
    setNewShipmentOpen(false);
    setNewOrigin('');
    setNewDest('');
    setNewCargo('');
    setNewWeight(0);
    setNewPlate('');
    setNewDriver('');
    setNewFreight(0);
    notify(
      lang === 'tr' ? `Yeni sefer ${created.id} kaydedildi.` : `New trip ${created.id} saved.`
    );
  };

  const handleEditShipmentField = (patch: Partial<Shipment>) => {
    if (!selectedShipment || !snapshotRef.current) return;
    const next = { ...selectedShipment, ...patch };
    setSelectedShipment(next);
    setSaveState('saving');

    if (shipmentSaveTimer.current) clearTimeout(shipmentSaveTimer.current);
    shipmentSaveTimer.current = setTimeout(async () => {
      if (!snapshotRef.current) return;
      const updatedShipments = snapshotRef.current.shipments.map((s) =>
        s.id === next.id ? { ...s, ...patch, id: s.id } : s
      );
      await persistSnapshot({ ...snapshotRef.current, shipments: updatedShipments });
    }, 450);
  };

  const handleUpdateShipmentStatus = async (id: string, status: ShipmentStatus) => {
    if (!snapshotRef.current) return;
    let updatedItem: Shipment | null = null;
    const updatedShipments = snapshotRef.current.shipments.map((s) => {
      if (s.id !== id) return s;
      updatedItem = {
        ...s,
        status,
        progressPct: status === 'delivered' ? 100 : s.progressPct,
      };
      return updatedItem;
    });
    if (updatedItem) setSelectedShipment(updatedItem);
    await persistSnapshot({ ...snapshotRef.current, shipments: updatedShipments });
    notify(lang === 'tr' ? 'Sefer durumu kaydedildi.' : 'Shipment status saved.');
  };

  const handleDeleteShipment = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      shipments: snapshotRef.current.shipments.filter((s) => s.id !== id),
    });
    setSelectedShipment(null);
    notify(lang === 'tr' ? 'Sefer kaydı silindi.' : 'Shipment deleted.');
  };

  // --- Vehicles CRUD ---
  const handleCreateVehicle = async (payload: Omit<Vehicle, 'id'>) => {
    if (!snapshotRef.current) return;
    const created: Vehicle = { ...payload, id: `V-${Date.now()}` };
    await persistSnapshot({
      ...snapshotRef.current,
      vehicles: [created, ...snapshotRef.current.vehicles],
    });
    notify(lang === 'tr' ? 'Yeni araç kaydedildi.' : 'Vehicle saved.');
  };

  const handleUpdateVehicle = async (id: string, patch: Partial<Vehicle>) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      vehicles: snapshotRef.current.vehicles.map((v) =>
        v.id === id ? { ...v, ...patch, id: v.id } : v
      ),
    });
    notify(lang === 'tr' ? 'Araç bilgileri güncellendi.' : 'Vehicle updated.');
  };

  const handleDeleteVehicle = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      vehicles: snapshotRef.current.vehicles.filter((v) => v.id !== id),
    });
    notify(lang === 'tr' ? 'Araç kaydı silindi.' : 'Vehicle deleted.');
  };

  // --- Payments CRUD ---
  const handleMarkPaymentPaid = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      payments: snapshotRef.current.payments.map((p) =>
        p.id === id ? { ...p, status: 'paid' } : p
      ),
    });
    notify(lang === 'tr' ? 'Ödeme kaydı güncellendi.' : 'Invoice marked as paid.');
  };

  const handleCreatePayment = async (payload: Omit<PaymentItem, 'id'>) => {
    if (!snapshotRef.current) return;
    const created: PaymentItem = { ...payload, id: `PAY-${Date.now()}` };
    await persistSnapshot({
      ...snapshotRef.current,
      payments: [created, ...snapshotRef.current.payments],
    });
    notify(lang === 'tr' ? 'Yeni finans kaydı eklendi.' : 'Payment record added.');
  };

  const handleUpdatePayment = async (id: string, patch: Partial<PaymentItem>) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      payments: snapshotRef.current.payments.map((p) =>
        p.id === id ? { ...p, ...patch, id: p.id } : p
      ),
    });
    notify(lang === 'tr' ? 'Finans kaydı güncellendi.' : 'Payment record updated.');
  };

  const handleDeletePayment = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      payments: snapshotRef.current.payments.filter((p) => p.id !== id),
    });
    notify(lang === 'tr' ? 'Finans kaydı silindi.' : 'Payment record deleted.');
  };

  // --- Personnel CRUD ---
  const handleCreatePersonnel = async (payload: Omit<Personnel, 'id'>) => {
    if (!snapshotRef.current) return;
    const created: Personnel = { ...payload, id: `P-${Date.now()}` };
    await persistSnapshot({
      ...snapshotRef.current,
      personnel: [created, ...snapshotRef.current.personnel],
    });
    notify(lang === 'tr' ? 'Personel kaydedildi.' : 'Personnel added.');
  };

  const handleUpdatePersonnel = async (id: string, patch: Partial<Personnel>) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      personnel: snapshotRef.current.personnel.map((p) =>
        p.id === id ? { ...p, ...patch, id: p.id } : p
      ),
    });
    notify(lang === 'tr' ? 'Personel bilgileri güncellendi.' : 'Personnel updated.');
  };

  const handleDeletePersonnel = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      personnel: snapshotRef.current.personnel.filter((p) => p.id !== id),
    });
    notify(lang === 'tr' ? 'Personel kaydı silindi.' : 'Personnel deleted.');
  };

  // --- Compliance CRUD ---
  const handleToggleRenewal = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      compliance: snapshotRef.current.compliance.map((c) =>
        c.id === id ? { ...c, renewalScheduled: !c.renewalScheduled } : c
      ),
    });
    notify(lang === 'tr' ? 'Yenileme planı güncellendi.' : 'Renewal schedule updated.');
  };

  const handleCreateCompliance = async (payload: Omit<ComplianceItem, 'id'>) => {
    if (!snapshotRef.current) return;
    const created: ComplianceItem = { ...payload, id: `CMP-${Date.now()}` };
    await persistSnapshot({
      ...snapshotRef.current,
      compliance: [created, ...snapshotRef.current.compliance],
    });
    notify(lang === 'tr' ? 'Evrak / poliçe eklendi.' : 'Compliance record added.');
  };

  const handleUpdateCompliance = async (id: string, patch: Partial<ComplianceItem>) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      compliance: snapshotRef.current.compliance.map((c) =>
        c.id === id ? { ...c, ...patch, id: c.id } : c
      ),
    });
    notify(lang === 'tr' ? 'Evrak / poliçe güncellendi.' : 'Compliance record updated.');
  };

  const handleDeleteCompliance = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      compliance: snapshotRef.current.compliance.filter((c) => c.id !== id),
    });
    notify(lang === 'tr' ? 'Evrak / poliçe silindi.' : 'Compliance record deleted.');
  };

  // --- Tax / SGK CRUD ---
  const handleCycleTaxStatus = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      taxSgk: snapshotRef.current.taxSgk.map((item) => {
        if (item.id !== id) return item;
        const next =
          item.status === 'preparing'
            ? 'approved'
            : item.status === 'approved'
            ? 'paid'
            : item.status;
        return { ...item, status: next };
      }),
    });
    notify(lang === 'tr' ? 'Beyanname durumu ilerletildi.' : 'Tax filing stage advanced.');
  };

  const handleCreateTaxSgk = async (payload: Omit<TaxSgkItem, 'id'>) => {
    if (!snapshotRef.current) return;
    const created: TaxSgkItem = { ...payload, id: `TAX-${Date.now()}` };
    await persistSnapshot({
      ...snapshotRef.current,
      taxSgk: [created, ...snapshotRef.current.taxSgk],
    });
    notify(lang === 'tr' ? 'Beyanname eklendi.' : 'Tax record added.');
  };

  const handleUpdateTaxSgk = async (id: string, patch: Partial<TaxSgkItem>) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      taxSgk: snapshotRef.current.taxSgk.map((item) =>
        item.id === id ? { ...item, ...patch, id: item.id } : item
      ),
    });
    notify(lang === 'tr' ? 'Beyanname güncellendi.' : 'Tax record updated.');
  };

  const handleDeleteTaxSgk = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      taxSgk: snapshotRef.current.taxSgk.filter((item) => item.id !== id),
    });
    notify(lang === 'tr' ? 'Beyanname silindi.' : 'Tax record deleted.');
  };

  // --- Parts & Requests CRUD ---
  const handleAdjustStock = async (id: string, delta: number) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      parts: snapshotRef.current.parts.map((p) =>
        p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p
      ),
    });
  };

  const handleCreatePart = async (payload: Omit<SparePart, 'id'>) => {
    if (!snapshotRef.current) return;
    const created: SparePart = { ...payload, id: `SP-${Date.now()}` };
    await persistSnapshot({
      ...snapshotRef.current,
      parts: [created, ...snapshotRef.current.parts],
    });
    notify(lang === 'tr' ? 'DAF parça stoka eklendi.' : 'Spare part added.');
  };

  const handleUpdatePart = async (id: string, patch: Partial<SparePart>) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      parts: snapshotRef.current.parts.map((p) =>
        p.id === id ? { ...p, ...patch, id: p.id } : p
      ),
    });
    notify(lang === 'tr' ? 'Parça bilgisi güncellendi.' : 'Spare part updated.');
  };

  const handleDeletePart = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      parts: snapshotRef.current.parts.filter((p) => p.id !== id),
    });
    notify(lang === 'tr' ? 'Parça kaydı silindi.' : 'Spare part deleted.');
  };

  const handleIssuePart = async (sku: string, plate: string, qty: number, mechanic: string) => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const target = current.parts.find((p) => p.sku === sku);
    if (!target) return;
    const safeQty = Math.max(1, Math.min(50, Number(qty) || 1));
    const now = new Date();
    const requestDate = `${now.toLocaleDateString('tr-TR')} · ${now.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const createdRequest = {
      id: `PR-${Date.now()}`,
      ticketNo: `AT-${now.getFullYear()}-${String(current.partRequests.length + 1).padStart(3, '0')}`,
      plate,
      partSku: sku,
      partNameTr: target.nameTr,
      partNameEn: target.nameEn,
      qty: safeQty,
      mechanic,
      requestDate,
      status: 'installing' as const,
    };
    await persistSnapshot({
      ...current,
      parts: current.parts.map((p) =>
        p.sku === sku ? { ...p, stock: Math.max(0, p.stock - safeQty) } : p
      ),
      partRequests: [createdRequest, ...current.partRequests],
    });
    notify(
      lang === 'tr'
        ? `${plate} için ${safeQty} adet ${sku} çıkışı yapıldı.`
        : `Issued ${safeQty}x ${sku} for ${plate}.`
    );
  };

  const handleUpdatePartRequestStatus = async (id: string, status: PartRequestStatus) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      partRequests: snapshotRef.current.partRequests.map((r) =>
        r.id === id ? { ...r, status } : r
      ),
    });
    notify(lang === 'tr' ? 'İş emri durumu güncellendi.' : 'Ticket status updated.');
  };

  const handleDeletePartRequest = async (id: string) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      partRequests: snapshotRef.current.partRequests.filter((r) => r.id !== id),
    });
    notify(lang === 'tr' ? 'İş emri silindi.' : 'Ticket deleted.');
  };

  // --- Settings & Profile (Auto-Save) ---
  const handleSaveProfile = (patch: Partial<CompanyProfile>) => {
    if (!snapshotRef.current) return;
    const nextSnapshot: DashboardSnapshot = {
      ...snapshotRef.current,
      companyProfile: { ...snapshotRef.current.companyProfile, ...patch },
    };
    snapshotRef.current = nextSnapshot;
    setSnapshot(nextSnapshot);
    setSaveState('saving');
    if (profileSaveTimer.current) clearTimeout(profileSaveTimer.current);
    profileSaveTimer.current = setTimeout(async () => {
      if (!snapshotRef.current) return;
      await persistSnapshot(snapshotRef.current);
    }, 400);
  };

  const handleSaveWarningDays = (days: number) => {
    if (!snapshotRef.current) return;
    const safeDays = Math.max(7, Math.min(45, Number(days) || 15));
    setWarningDaysDraft(safeDays);
    const nextSnapshot: DashboardSnapshot = {
      ...snapshotRef.current,
      warningDaysThreshold: safeDays,
    };
    snapshotRef.current = nextSnapshot;
    setSnapshot(nextSnapshot);
    setSaveState('saving');
    if (warningSaveTimer.current) clearTimeout(warningSaveTimer.current);
    warningSaveTimer.current = setTimeout(async () => {
      if (!snapshotRef.current) return;
      await persistSnapshot(snapshotRef.current);
    }, 350);
  };

  // --- Trio Mobil Sync & Config ---
  const handleSaveTrioConfig = async (cfg: TrioConfig) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      trioConfig: { ...cfg, lastSyncAt: new Date().toISOString() },
    });
    notify(lang === 'tr' ? 'Trio Mobil API ayarları kaydedildi.' : 'Trio Mobil API settings saved.');
  };

  const handleSyncTrio = async () => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const cfg = current.trioConfig || DEFAULT_TRIO_CONFIG;

    if (cfg.mode === 'live') {
      const baseUrl = normalizeTrioBaseUrl(cfg.apiBaseUrl);
      let token = (cfg.apiKey || '').trim();

      if (!token && cfg.username?.trim() && cfg.password?.trim()) {
        const authRes = await authenticateTrio(baseUrl, cfg.username, cfg.password);
        if (!authRes.ok || !authRes.token) {
          notify(
            lang === 'tr'
              ? `Trio Mobil giriş hatası: ${authRes.detail || 'Bilgileri kontrol edin.'}`
              : `Trio auth failed: ${authRes.detail || 'Check credentials.'}`
          );
          return;
        }
        token = authRes.token;
      }

      if (!token) {
        notify(
          lang === 'tr'
            ? 'Canlı mod için Trio Mobil kullanıcı adı/şifre veya Token girin.'
            : 'Enter Trio Mobil credentials or Token for live mode.'
        );
        return;
      }

      let locRes = await fetchTrioLatestLocations(baseUrl, token);
      if (!locRes.ok && locRes.status === 401 && cfg.username?.trim() && cfg.password?.trim()) {
        const reAuth = await authenticateTrio(baseUrl, cfg.username, cfg.password);
        if (reAuth.ok && reAuth.token) {
          token = reAuth.token;
          locRes = await fetchTrioLatestLocations(baseUrl, token);
        }
      }

      if (!locRes.ok || !locRes.items) {
        notify(
          lang === 'tr'
            ? `Trio API yanıt vermedi (${locRes.status || 'Ağ'}): ${locRes.detail || 'CORS veya yetki kontrol edin.'}`
            : `Live Trio API unreachable: ${locRes.detail || 'Check CORS or token.'}`
        );
        return;
      }

      const normPlate = (p?: string) => String(p || '').replace(/\s+/g, '').toUpperCase();
      const mapByPlate = new Map(
        locRes.items
          .filter((item) => item.vehicle?.licensePlate)
          .map((item) => [normPlate(item.vehicle.licensePlate), item])
      );

      let matchedCount = 0;
      const updatedVehicles = current.vehicles.map((v) => {
        const live = mapByPlate.get(normPlate(v.plate));
        if (!live) return v;
        matchedCount += 1;
        const speed = typeof live.speed === 'number' ? live.speed : v.speedKmh || 0;
        const ign: Vehicle['ignition'] =
          speed > 3 ? 'on' : live.ignition === 'ON' ? 'idle' : 'off';
        const signalTime = live.ts
          ? new Date(live.ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
          : new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        return {
          ...v,
          lat: live.location?.lat ?? v.lat,
          lng: live.location?.lon ?? v.lng,
          currentLocation: live.location?.address || v.currentLocation,
          speedKmh: speed,
          odometerKm: typeof live.mileage === 'number' ? live.mileage : v.odometerKm,
          ignition: ign,
          status: speed > 3 ? ('on_road' as const) : v.status === 'maintenance' ? ('maintenance' as const) : ('idle' as const),
          lastSignalAt: signalTime,
        };
      });

      await persistSnapshot({
        ...current,
        vehicles: updatedVehicles,
        trioConfig: {
          ...cfg,
          apiBaseUrl: baseUrl,
          apiKey: token,
          lastSyncAt: new Date().toISOString(),
        },
      });
      notify(
        lang === 'tr'
          ? `Trio Mobil canlı verileri eşitlendi (${matchedCount}/${locRes.items.length} araç).`
          : `Trio Mobil live telemetry synced (${matchedCount} vehicles).`
      );
      return;
    }

    // Demo telemetry refresh
    const updatedVehicles = current.vehicles.map((v) => {
      const base = enrichVehicleTelemetry(v);
      if (base.status !== 'on_road') return base;
      const jitterLat = (Math.random() - 0.5) * 0.04;
      const jitterLng = (Math.random() - 0.5) * 0.04;
      const nextSpeed = Math.max(68, Math.min(90, Math.round((base.speedKmh || 80) + (Math.random() - 0.5) * 8)));
      return {
        ...base,
        lat: Number(((base.lat || 40.75) + jitterLat).toFixed(4)),
        lng: Number(((base.lng || 30.4) + jitterLng).toFixed(4)),
        speedKmh: nextSpeed,
        odometerKm: base.odometerKm + 4,
        lastSignalAt: new Date().toLocaleTimeString('tr-TR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    });
    await persistSnapshot({
      ...current,
      vehicles: updatedVehicles,
      trioConfig: { ...cfg, lastSyncAt: new Date().toISOString() },
    });
    notify(lang === 'tr' ? 'Trio telemetri verileri güncellendi.' : 'Trio telemetry refreshed.');
  };

  // --- Bulk Excel / CSV Import Handlers ---
  const handleImportShipments = async (items: Shipment[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const next = mode === 'replace' ? items : [...items, ...current.shipments];
    await persistSnapshot({ ...current, shipments: next });
    notify(
      lang === 'tr'
        ? `${items.length} sefer kaydı Excel’den aktarıldı.`
        : `${items.length} shipments imported from Excel.`
    );
  };

  const handleImportVehicles = async (items: Vehicle[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const enriched = items.map(enrichVehicleTelemetry);
    const next = mode === 'replace' ? enriched : [...enriched, ...current.vehicles];
    await persistSnapshot({ ...current, vehicles: next });
    notify(
      lang === 'tr'
        ? `${items.length} araç kaydı Excel’den aktarıldı.`
        : `${items.length} vehicles imported from Excel.`
    );
  };

  const handleImportPayments = async (items: PaymentItem[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const next = mode === 'replace' ? items : [...items, ...current.payments];
    await persistSnapshot({ ...current, payments: next });
    notify(
      lang === 'tr'
        ? `${items.length} finans kaydı Excel’den aktarıldı.`
        : `${items.length} payments imported from Excel.`
    );
  };

  const handleImportPersonnel = async (items: Personnel[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const next = mode === 'replace' ? items : [...items, ...current.personnel];
    await persistSnapshot({ ...current, personnel: next });
    notify(
      lang === 'tr'
        ? `${items.length} personel kaydı Excel’den aktarıldı.`
        : `${items.length} personnel imported from Excel.`
    );
  };

  const handleImportCompliance = async (items: ComplianceItem[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const next = mode === 'replace' ? items : [...items, ...current.compliance];
    await persistSnapshot({ ...current, compliance: next });
    notify(
      lang === 'tr'
        ? `${items.length} evrak / poliçe Excel’den aktarıldı.`
        : `${items.length} compliance records imported from Excel.`
    );
  };

  const handleImportTaxSgk = async (items: TaxSgkItem[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const next = mode === 'replace' ? items : [...items, ...current.taxSgk];
    await persistSnapshot({ ...current, taxSgk: next });
    notify(
      lang === 'tr'
        ? `${items.length} beyanname kaydı Excel’den aktarıldı.`
        : `${items.length} tax filings imported from Excel.`
    );
  };

  const handleImportParts = async (items: SparePart[], mode: 'append' | 'replace') => {
    if (!snapshotRef.current) return;
    const current = snapshotRef.current;
    const next = mode === 'replace' ? items : [...items, ...current.parts];
    await persistSnapshot({ ...current, parts: next });
    notify(
      lang === 'tr'
        ? `${items.length} parça kaydı Excel’den aktarıldı.`
        : `${items.length} spare parts imported from Excel.`
    );
  };

  const handleSaveAiConfig = async (cfg: AiConfig) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      aiConfig: cfg,
    });
    notify(lang === 'tr' ? 'AI API ayarları kaydedildi.' : 'AI API settings saved.');
  };

  const handleCommitDataHubImport = async (
    target: ImportEntityType,
    items: Record<string, unknown>[],
    mode: 'append' | 'replace'
  ) => {
    if (target === 'shipments') await handleImportShipments(items as unknown as Shipment[], mode);
    else if (target === 'vehicles') await handleImportVehicles(items as unknown as Vehicle[], mode);
    else if (target === 'payments') await handleImportPayments(items as unknown as PaymentItem[], mode);
    else if (target === 'personnel') await handleImportPersonnel(items as unknown as Personnel[], mode);
    else if (target === 'compliance') await handleImportCompliance(items as unknown as ComplianceItem[], mode);
    else if (target === 'taxSgk') await handleImportTaxSgk(items as unknown as TaxSgkItem[], mode);
    else if (target === 'parts') await handleImportParts(items as unknown as SparePart[], mode);
  };

  // --- Category Renaming & Dynamic Custom Categories ---
  const handleRenameCategory = async (navKey: string, newLabel: string) => {
    if (!snapshotRef.current) return;
    const clean = newLabel.trim();
    if (!clean) return;
    const nextLabels = { ...(snapshotRef.current.categoryLabels || {}), [navKey]: clean };
    await persistSnapshot({ ...snapshotRef.current, categoryLabels: nextLabels });
    notify(
      lang === 'tr'
        ? `Kategori adı "${clean}" olarak güncellendi.`
        : `Category renamed to "${clean}".`
    );
  };

  const handleResetCategoryLabels = async () => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, categoryLabels: {} });
    notify(
      lang === 'tr'
        ? 'Tüm kategori isimleri varsayılana sıfırlandı.'
        : 'All category names reset to default.'
    );
  };

  const handleCreateCustomCategory = async (
    name: string,
    columns: string[],
    rows: Array<Record<string, string>>
  ): Promise<string> => {
    if (!snapshotRef.current) return '';
    const now = new Date().toISOString();
    const id = `cat-${Date.now()}`;
    const created: CustomCategory = {
      id,
      name: name.trim(),
      columns: columns.length > 0 ? columns : ['Açıklama'],
      rows,
      createdAt: now,
      updatedAt: now,
    };
    const existing = snapshotRef.current.customCategories || [];
    await persistSnapshot({
      ...snapshotRef.current,
      customCategories: [...existing, created],
    });
    notify(
      lang === 'tr'
        ? `"${created.name}" özel kategorisi oluşturuldu.`
        : `Custom category "${created.name}" created.`
    );
    return id;
  };

  const handleUpdateCustomCategory = async (id: string, patch: Partial<CustomCategory>) => {
    if (!snapshotRef.current) return;
    const existing = snapshotRef.current.customCategories || [];
    const next = existing.map((c) =>
      c.id === id ? { ...c, ...patch, id: c.id, updatedAt: new Date().toISOString() } : c
    );
    await persistSnapshot({ ...snapshotRef.current, customCategories: next });
    notify(lang === 'tr' ? 'Özel kategori güncellendi.' : 'Custom category updated.');
  };

  const handleDeleteCustomCategory = async (id: string) => {
    if (!snapshotRef.current) return;
    const existing = snapshotRef.current.customCategories || [];
    const next = existing.filter((c) => c.id !== id);
    await persistSnapshot({ ...snapshotRef.current, customCategories: next });
    if (activeRoute === `custom:${id}`) {
      setActiveRoute('dashboard');
    }
    notify(lang === 'tr' ? 'Özel kategori silindi.' : 'Custom category deleted.');
  };

  const handleAppendCustomCategory = async (
    id: string,
    columns: string[],
    rows: Array<Record<string, string>>,
    mode: 'append' | 'replace'
  ) => {
    if (!snapshotRef.current) return;
    const existing = snapshotRef.current.customCategories || [];
    const next = existing.map((c) => {
      if (c.id !== id) return c;
      const mergedCols = Array.from(new Set([...c.columns, ...columns]));
      const nextRows = mode === 'replace' ? rows : [...rows, ...c.rows];
      return {
        ...c,
        columns: mergedCols,
        rows: nextRows,
        updatedAt: new Date().toISOString(),
      };
    });
    await persistSnapshot({ ...snapshotRef.current, customCategories: next });
    notify(
      lang === 'tr'
        ? `${rows.length} kayıt özel kategoriye aktarıldı.`
        : `${rows.length} records added to custom category.`
    );
  };

  const handleClearAnnouncement = async () => {
    if (!snapshotRef.current) return;
    await persistSnapshot({
      ...snapshotRef.current,
      siteConfig: {
        ...(snapshotRef.current.siteConfig || {}),
        announcement: null,
      },
    });
    notify(lang === 'tr' ? 'Duyuru bandı kaldırıldı.' : 'Announcement dismissed.');
  };

  const handleRestoreSnapshot = async (prev: DashboardSnapshot) => {
    await persistSnapshot(prev);
    notify(lang === 'tr' ? 'Son AI değişikliği geri alındı.' : 'Last AI change reverted.');
  };

  const handleUpdateMonthlySheets = async (next: MonthlyVehicleSheet[]) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, monthlySheets: next });
    notify(lang === 'tr' ? 'Aylık araç bilgisi güncellendi.' : 'Monthly fleet sheet updated.');
  };

  const handleUpdateFirmDirectory = async (next: FirmDirectoryEntry[]) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, firmDirectory: next });
    notify(lang === 'tr' ? 'Firmalar rehberi güncellendi.' : 'Firm directory updated.');
  };

  const handleAddFuelLog = async (sheetId: string, log: Omit<FuelKmLog, 'id'>) => {
    if (!snapshotRef.current) return;
    const sheets = snapshotRef.current.monthlySheets || [];
    const created: FuelKmLog = { ...log, id: `FKM-${Date.now()}` };
    const next = sheets.map((s) =>
      s.id === sheetId ? { ...s, fuelLogs: [...s.fuelLogs, created] } : s
    );
    await persistSnapshot({ ...snapshotRef.current, monthlySheets: next });
    notify(lang === 'tr' ? 'Yakıt / KM kaydı eklendi.' : 'Fuel / KM log added.');
  };

  const handleDeleteFuelLog = async (sheetId: string, logId: string) => {
    if (!snapshotRef.current) return;
    const sheets = snapshotRef.current.monthlySheets || [];
    const next = sheets.map((s) =>
      s.id === sheetId ? { ...s, fuelLogs: s.fuelLogs.filter((l) => l.id !== logId) } : s
    );
    await persistSnapshot({ ...snapshotRef.current, monthlySheets: next });
    notify(lang === 'tr' ? 'Yakıt / KM kaydı silindi.' : 'Fuel / KM log deleted.');
  };

  const handleExecuteAiAction = async (
    a: DataAnalysisResult
  ): Promise<{ ok: boolean; createdCustomId?: string; prevSnapshot?: DashboardSnapshot }> => {
    if (!snapshotRef.current) return { ok: false };
    const prevSnapshot: DashboardSnapshot = JSON.parse(JSON.stringify(snapshotRef.current));
    const current = snapshotRef.current;

    const getCollectionKey = (tKey: ImportEntityType) => tKey;
    const matchFieldVal = (
      item: Record<string, unknown>,
      matchField?: string,
      matchValue?: string
    ): boolean => {
      if (!matchValue) return false;
      const needle = matchValue.trim().toLocaleLowerCase('tr-TR');
      if (matchField && item[matchField] !== undefined) {
        return String(item[matchField]).toLocaleLowerCase('tr-TR').includes(needle);
      }
      return Object.values(item).some((v) =>
        String(v ?? '').toLocaleLowerCase('tr-TR').includes(needle)
      );
    };

    if (a.action === 'rename_category' && a.renameNavKey && a.renameNewLabel) {
      await handleRenameCategory(a.renameNavKey, a.renameNewLabel);
      return { ok: true, prevSnapshot };
    }
    if (a.action === 'rename_and_import' && a.renameNavKey && a.renameNewLabel) {
      const nextLabels = {
        ...(current.categoryLabels || {}),
        [a.renameNavKey]: a.renameNewLabel.trim(),
      };
      const colKey = getCollectionKey(a.target);
      const existingArr = (current[colKey] as unknown as Record<string, unknown>[]) || [];
      const nextArr = a.mode === 'replace' ? a.items : [...a.items, ...existingArr];
      await persistSnapshot({
        ...current,
        categoryLabels: nextLabels,
        [colKey]: nextArr,
      });
      notify(
        lang === 'tr'
          ? `Kategori "${a.renameNewLabel}" olarak adlandırıldı ve ${a.items.length} kayıt eklendi.`
          : `Category renamed to "${a.renameNewLabel}" and ${a.items.length} records added.`
      );
      return { ok: true, prevSnapshot };
    }
    if (a.action === 'create_custom_category' && a.customCategoryName) {
      const createdCustomId = await handleCreateCustomCategory(
        a.customCategoryName,
        a.customColumns || [],
        a.customRows || []
      );
      return { ok: true, createdCustomId, prevSnapshot };
    }
    if (a.action === 'append_custom_category' && a.customCategoryId) {
      await handleAppendCustomCategory(
        a.customCategoryId,
        a.customColumns || [],
        a.customRows || [],
        a.mode
      );
      return { ok: true, createdCustomId: a.customCategoryId, prevSnapshot };
    }
    if (a.action === 'manage_custom_category' && a.customCategoryOp?.customCategoryId) {
      const op = a.customCategoryOp;
      const existing = current.customCategories || [];
      if (op.operation === 'delete') {
        await handleDeleteCustomCategory(op.customCategoryId);
        return { ok: true, prevSnapshot };
      }
      const nextCats = existing.map((c) => {
        if (c.id !== op.customCategoryId) return c;
        return {
          ...c,
          ...(op.operation === 'rename' && op.newName ? { name: op.newName.trim() } : {}),
          ...(op.operation === 'update_columns' && op.columns ? { columns: op.columns } : {}),
          updatedAt: new Date().toISOString(),
        };
      });
      await persistSnapshot({ ...current, customCategories: nextCats });
      notify(lang === 'tr' ? 'Özel kategori AI tarafından güncellendi.' : 'Custom category updated by AI.');
      return { ok: true, createdCustomId: op.customCategoryId, prevSnapshot };
    }
    if (a.action === 'update_records' && a.recordUpdates && a.recordUpdates.length > 0) {
      const colKey = getCollectionKey(a.target);
      const arr = ((current[colKey] as unknown as Record<string, unknown>[]) || []).slice();
      let updatedCount = 0;
      const nextArr = arr.map((item) => {
        const matchedUpdate = a.recordUpdates!.find(
          (u) =>
            (u.id && String(item.id) === String(u.id)) ||
            matchFieldVal(item, u.matchField, u.matchValue)
        );
        if (!matchedUpdate) return item;
        updatedCount += 1;
        return { ...item, ...matchedUpdate.patch, id: item.id };
      });
      await persistSnapshot({ ...current, [colKey]: nextArr });
      notify(
        lang === 'tr'
          ? `${updatedCount} kayıt AI tarafından güncellendi.`
          : `${updatedCount} records updated by AI.`
      );
      return { ok: true, prevSnapshot };
    }
    if (a.action === 'delete_records' && a.deleteSpec) {
      const colKey = getCollectionKey(a.target);
      const spec = a.deleteSpec;
      const arr = (current[colKey] as unknown as Record<string, unknown>[]) || [];
      const nextArr = spec.deleteAll
        ? []
        : arr.filter((item) => {
            if (spec.ids && spec.ids.includes(String(item.id))) return false;
            if (spec.matchValue && matchFieldVal(item, spec.matchField, spec.matchValue)) return false;
            return true;
          });
      const removedCount = arr.length - nextArr.length;
      await persistSnapshot({ ...current, [colKey]: nextArr });
      notify(
        lang === 'tr'
          ? `${removedCount} kayıt AI tarafından silindi.`
          : `${removedCount} records deleted by AI.`
      );
      return { ok: true, prevSnapshot };
    }
    if (a.action === 'update_profile' && a.profilePatch) {
      const { warningDaysThreshold, ...companyPatch } = a.profilePatch;
      const safeDays =
        warningDaysThreshold !== undefined
          ? Math.max(7, Math.min(45, Number(warningDaysThreshold) || 15))
          : current.warningDaysThreshold;
      if (warningDaysThreshold !== undefined) {
        setWarningDaysDraft(safeDays);
      }
      await persistSnapshot({
        ...current,
        warningDaysThreshold: safeDays,
        companyProfile: { ...current.companyProfile, ...companyPatch },
      });
      notify(lang === 'tr' ? 'Profil / eşik ayarları AI tarafından güncellendi.' : 'Profile updated by AI.');
      return { ok: true, prevSnapshot };
    }
    if (a.action === 'update_site_settings' && a.siteConfigPatch) {
      const { resetCategoryLabels, categoryLabelsPatch, hiddenRoutes, dashboardTitles, ...restSite } =
        a.siteConfigPatch;
      const protectedRoutes = new Set(['dashboard', 'data-hub', 'settings']);
      const nextLabels = resetCategoryLabels
        ? {}
        : categoryLabelsPatch
        ? { ...(current.categoryLabels || {}), ...categoryLabelsPatch }
        : current.categoryLabels;
      const currentSite = current.siteConfig || {};
      const nextSiteConfig = {
        ...currentSite,
        ...restSite,
        ...(hiddenRoutes
          ? { hiddenRoutes: hiddenRoutes.filter((r) => !protectedRoutes.has(r)) }
          : {}),
        ...(dashboardTitles
          ? { dashboardTitles: { ...(currentSite.dashboardTitles || {}), ...dashboardTitles } }
          : {}),
      };
      await persistSnapshot({
        ...current,
        categoryLabels: nextLabels,
        siteConfig: nextSiteConfig,
      });
      notify(lang === 'tr' ? 'Site ayarları AI tarafından güncellendi.' : 'Site settings updated by AI.');
      return { ok: true, prevSnapshot };
    }
    if (a.items.length > 0) {
      await handleCommitDataHubImport(a.target, a.items, a.mode);
      return { ok: true, prevSnapshot };
    }
    return { ok: false };
  };

  const handleExportFullExcel = () => {
    if (!snapshotRef.current) return;
    exportFullOperationsWorkbook(snapshotRef.current, lang);
    notify(
      lang === 'tr'
        ? '8 sekmeli Excel raporu (.xlsx) indirildi.'
        : '8-sheet Excel workbook (.xlsx) downloaded.'
    );
  };

  if (!snapshot) {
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
    <LanguageContext.Provider value={{ lang, setLang, t: effectiveT }}>
      <div className="min-h-screen flex bg-[#F1F5F9] text-slate-900">
        <Sidebar
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          complianceWarningCount={complianceWarningCount}
          taxPendingCount={taxPendingCount}
          lowStockCount={lowStockCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          managerName={snapshot.companyProfile.managerName}
          managerRole={managerRole}
          logoUrl={logoUrl}
          customCategories={snapshot.customCategories || []}
          hiddenRoutes={snapshot.siteConfig?.hiddenRoutes || []}
          activeTrucksCount={snapshot.vehicles.filter((v) => v.status === 'on_road').length}
          totalTrucksCount={snapshot.vehicles.length}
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
            payments={snapshot.payments}
            personnel={snapshot.personnel}
            compliance={snapshot.compliance}
            taxSgk={snapshot.taxSgk}
            customCategories={snapshot.customCategories || []}
            categoryLabels={snapshot.categoryLabels || {}}
            managerName={snapshot.companyProfile.managerName}
            managerRole={managerRole}
            saveState={saveState}
            lastSavedAt={snapshot.lastSavedAt}
            onExportFullExcel={handleExportFullExcel}
            onLogout={handleLogout}
          />

          <main className="flex-1 p-3.5 sm:p-6 pb-24 lg:pb-6 max-w-[1600px] w-full mx-auto">
            {snapshot.siteConfig?.announcement?.text && (
              <div
                className={`mb-4 px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-semibold shadow-sm ${
                  snapshot.siteConfig.announcement.tone === 'warning'
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : snapshot.siteConfig.announcement.tone === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : snapshot.siteConfig.announcement.tone === 'danger'
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : 'bg-blue-50 border-blue-300 text-[#0B2147]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span className="truncate sm:whitespace-normal">
                    {snapshot.siteConfig.announcement.text}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearAnnouncement}
                  aria-label="Duyuruyu kapat"
                  className="p-1 rounded-md hover:bg-black/5 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div key={activeRoute} className="asav-view-enter">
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
                warningDaysThreshold={snapshot.warningDaysThreshold}
                fleetImageUrl={fleetImageUrl}
                partsImageUrl={partsImageUrl}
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
                onImportShipments={handleImportShipments}
                onImportVehicles={handleImportVehicles}
                monthlySheets={snapshot.monthlySheets || []}
                onUpdateMonthlySheets={handleUpdateMonthlySheets}
              />
            )}

            {activeRoute === 'transport-monthly' && (
              <Suspense
                fallback={
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    {lang === 'tr' ? 'Aylık araç bilgisi yükleniyor...' : 'Loading monthly reports...'}
                  </div>
                }
              >
                <MonthlyFleetView
                  sheets={snapshot.monthlySheets || []}
                  firmDirectory={snapshot.firmDirectory || []}
                  onUpdateSheets={handleUpdateMonthlySheets}
                  onUpdateFirmDirectory={handleUpdateFirmDirectory}
                />
              </Suspense>
            )}

            {activeRoute === 'transport-fuel' && (
              <Suspense
                fallback={
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    {lang === 'tr' ? 'Yakıt takibi yükleniyor...' : 'Loading fuel tracking...'}
                  </div>
                }
              >
                <FuelTrackingView
                  sheets={snapshot.monthlySheets || []}
                  onAddFuelLog={handleAddFuelLog}
                  onDeleteFuelLog={handleDeleteFuelLog}
                />
              </Suspense>
            )}

            {activeRoute === 'transport-trio' && (
              <Suspense
                fallback={
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    {lang === 'tr' ? 'Harita yükleniyor...' : 'Loading map...'}
                  </div>
                }
              >
                <TrioTrackingView
                  vehicles={snapshot.vehicles}
                  trioConfig={snapshot.trioConfig || DEFAULT_TRIO_CONFIG}
                  onSyncTrio={handleSyncTrio}
                  onSaveTrioConfig={handleSaveTrioConfig}
                />
              </Suspense>
            )}

            {activeRoute === 'payments' && (
              <PaymentsView
                payments={snapshot.payments}
                monthlyPerf={snapshot.monthlyPerformance}
                onMarkPaid={handleMarkPaymentPaid}
                onCreatePayment={handleCreatePayment}
                onUpdatePayment={handleUpdatePayment}
                onDeletePayment={handleDeletePayment}
                onImportPayments={handleImportPayments}
              />
            )}

            {activeRoute === 'personnel' && (
              <PersonnelView
                personnel={snapshot.personnel}
                onCreatePersonnel={handleCreatePersonnel}
                onUpdatePersonnel={handleUpdatePersonnel}
                onDeletePersonnel={handleDeletePersonnel}
                onImportPersonnel={handleImportPersonnel}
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
                onImportCompliance={handleImportCompliance}
              />
            )}

            {activeRoute === 'tax-sgk' && (
              <TaxSgkView
                items={snapshot.taxSgk}
                onCycleStatus={handleCycleTaxStatus}
                onCreateTaxSgk={handleCreateTaxSgk}
                onUpdateTaxSgk={handleUpdateTaxSgk}
                onDeleteTaxSgk={handleDeleteTaxSgk}
                onImportTaxSgk={handleImportTaxSgk}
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
                personnel={snapshot.personnel}
                onAdjustStock={handleAdjustStock}
                onIssuePart={handleIssuePart}
                onCreatePart={handleCreatePart}
                onUpdatePart={handleUpdatePart}
                onDeletePart={handleDeletePart}
                onUpdatePartRequestStatus={handleUpdatePartRequestStatus}
                onDeletePartRequest={handleDeletePartRequest}
                onImportParts={handleImportParts}
              />
            )}

            {activeRoute === 'data-hub' && (
              <Suspense
                fallback={
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    {lang === 'tr' ? 'Veri merkezi yükleniyor...' : 'Loading Data Hub...'}
                  </div>
                }
              >
                <DataHubView
                  counts={{
                    shipments: snapshot.shipments.length,
                    vehicles: snapshot.vehicles.length,
                    payments: snapshot.payments.length,
                    personnel: snapshot.personnel.length,
                    compliance: snapshot.compliance.length,
                    taxSgk: snapshot.taxSgk.length,
                    parts: snapshot.parts.length,
                  }}
                  snapshot={snapshot}
                  aiConfig={snapshot.aiConfig || DEFAULT_AI_CONFIG}
                  customCategories={snapshot.customCategories || []}
                  categoryLabels={snapshot.categoryLabels || {}}
                  onCommitImport={handleCommitDataHubImport}
                  onRenameCategory={handleRenameCategory}
                  onResetCategoryLabels={handleResetCategoryLabels}
                  onCreateCustomCategory={handleCreateCustomCategory}
                  onAppendCustomCategory={handleAppendCustomCategory}
                  onExecuteAiAction={handleExecuteAiAction}
                  onRestoreSnapshot={handleRestoreSnapshot}
                  onSaveAiConfig={handleSaveAiConfig}
                  onNavigate={setActiveRoute}
                />
              </Suspense>
            )}

            {activeCustomCategory && (
              <Suspense
                fallback={
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    {lang === 'tr' ? 'Kategori yükleniyor...' : 'Loading category...'}
                  </div>
                }
              >
                <CustomCategoryView
                  category={activeCustomCategory}
                  onUpdateCategory={handleUpdateCustomCategory}
                  onDeleteCategory={handleDeleteCustomCategory}
                />
              </Suspense>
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
            </div>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.tables.plate}</label>
                <input
                  type="text"
                  list="asav-vehicle-plates"
                  required
                  value={newPlate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewPlate(val);
                    const matched = snapshot.vehicles.find(
                      (v) => v.plate.toLowerCase() === val.trim().toLowerCase()
                    );
                    if (matched && !newDriver) setNewDriver(matched.driverName);
                  }}
                  placeholder={lang === 'tr' ? 'Örn: 54 ABC 123' : 'e.g. 54 ABC 123'}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
                <datalist id="asav-vehicle-plates">
                  {snapshot.vehicles.map((v) => (
                    <option key={v.id} value={v.plate}>
                      {v.model} ({v.driverName})
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t.categories.driver}
                </label>
                <input
                  type="text"
                  value={newDriver}
                  onChange={(e) => setNewDriver(e.target.value)}
                  placeholder={lang === 'tr' ? 'Şoför adı soyadı' : 'Driver full name'}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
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
                  placeholder={lang === 'tr' ? 'Örn: Sakarya' : 'e.g. Sakarya'}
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
                  placeholder={lang === 'tr' ? 'Örn: İstanbul' : 'e.g. Istanbul'}
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'tr' ? 'Yük Cinsi' : 'Cargo Type'}
                </label>
                <input
                  type="text"
                  value={newCargo}
                  onChange={(e) => setNewCargo(e.target.value)}
                  placeholder={lang === 'tr' ? 'Örn: Paletli Yük' : 'e.g. Palletized Cargo'}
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
                  min={0}
                  max={40}
                  value={newWeight}
                  onChange={(e) => setNewWeight(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {lang === 'tr' ? 'Navlun (₺)' : 'Freight (₺)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={newFreight}
                  onChange={(e) => setNewFreight(Number(e.target.value))}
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
          <div className="asav-toast-in fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto sm:right-5 z-50 bg-[#0B2147] text-white px-4 py-3 rounded-xl shadow-xl border border-white/15 flex items-center gap-2.5 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        <MobileBottomNav
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />
      </div>
    </LanguageContext.Provider>
  );
}

export default ProtectedDashboard;
