import React, { useMemo, useState } from 'react';
import { Truck, Map, PackageCheck, Plus, Search, MapPin, Gauge, Pencil, Trash2, Radio, FileSpreadsheet, Upload, Calendar } from 'lucide-react';
import {
  MonthlyTripRow,
  MonthlyVehicleSheet,
  NavRoute,
  RouteCorridor,
  Shipment,
  ShipmentStatus,
  Vehicle,
  VehicleStatus,
} from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ExcelImportModal } from '../components/common/ExcelImportModal';
import { exportSheetToExcel, trShipmentStatus, trVehicleStatus } from '../utils/excel';

interface TransportViewProps {
  activeSubRoute: 'transport-shipments' | 'transport-fleet' | 'transport-routes';
  onNavigate: (route: NavRoute) => void;
  shipments: Shipment[];
  vehicles: Vehicle[];
  corridors: RouteCorridor[];
  monthlySheets?: MonthlyVehicleSheet[];
  onUpdateMonthlySheets?: (next: MonthlyVehicleSheet[]) => Promise<void>;
  onSelectShipment: (shipment: Shipment) => void;
  onOpenNewShipment: () => void;
  onCreateVehicle: (payload: Omit<Vehicle, 'id'>) => void;
  onUpdateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  onDeleteVehicle: (id: string) => void;
  onImportShipments: (items: Shipment[], mode: 'append' | 'replace') => Promise<void>;
  onImportVehicles: (items: Vehicle[], mode: 'append' | 'replace') => Promise<void>;
}

const MONTHS_2026: Array<{ key: string; label: string }> = [
  { key: '2026-01', label: 'Ocak 2026' },
  { key: '2026-02', label: 'Şubat 2026' },
  { key: '2026-03', label: 'Mart 2026' },
  { key: '2026-04', label: 'Nisan 2026' },
  { key: '2026-05', label: 'Mayıs 2026' },
  { key: '2026-06', label: 'Haziran 2026' },
  { key: '2026-07', label: 'Temmuz 2026' },
  { key: '2026-08', label: 'Ağustos 2026' },
  { key: '2026-09', label: 'Eylül 2026' },
  { key: '2026-10', label: 'Ekim 2026' },
  { key: '2026-11', label: 'Kasım 2026' },
  { key: '2026-12', label: 'Aralık 2026' },
];

const TODAY_REF = new Date('2026-12-02T00:00:00Z');

function calcTripExp(t: MonthlyTripRow): number {
  return (t.hgs || 0) + (t.commission || 0) + (t.allowance || 0) + (t.fuel || 0) + (t.otherExpense || 0);
}

function getDueBadge(t: MonthlyTripRow): { label: string; isOverdue: boolean; cls: string } {
  if (t.paymentStatus === 'ÖDENDİ') {
    return { label: '✔ ÖDENDİ', isOverdue: false, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  const m = t.plannedPayDate.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) {
    return { label: '⏳ BEKLİYOR', isOverdue: false, cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  const diff = Math.round((d.getTime() - TODAY_REF.getTime()) / (24 * 3600 * 1000));
  if (diff < 0) {
    return { label: `⚠️ ${Math.abs(diff)} gün gecikti`, isOverdue: true, cls: 'bg-red-50 text-red-700 border-red-200' };
  }
  if (diff <= 3) {
    return {
      label: diff === 0 ? '⏳ BUGÜN VADE' : `⏳ ${diff} GÜN KALDI`,
      isOverdue: false,
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return { label: `🗓️ ${diff} gün var`, isOverdue: false, cls: 'bg-sky-50 text-sky-700 border-sky-200' };
}

const emptyVehicleForm: Omit<Vehicle, 'id'> = {
  plate: '',
  trailerPlate: '',
  model: '',
  year: new Date().getFullYear(),
  status: 'idle',
  driverName: '',
  odometerKm: 0,
  nextServiceKm: 0,
  fuelAvgL100: 0,
  currentLocation: '',
  assignedRoute: '',
};

export const TransportView: React.FC<TransportViewProps> = ({
  activeSubRoute,
  onNavigate,
  shipments,
  vehicles,
  corridors,
  monthlySheets = [],
  onUpdateMonthlySheets,
  onSelectShipment,
  onOpenNewShipment,
  onCreateVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onImportShipments,
  onImportVehicles,
}) => {
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ShipmentStatus>('all');
  const [vehicleFilter, setVehicleFilter] = useState<'all' | VehicleStatus>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(
    () => monthlySheets[0]?.monthKey || '2026-11'
  );
  const [selectedPlate, setSelectedPlate] = useState<string>('ALL');
  const [fleetPayFilter, setFleetPayFilter] = useState<'all' | 'ÖDENDİ' | 'BEKLİYOR'>('all');
  const [hoveredCorridor, setHoveredCorridor] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vForm, setVForm] = useState<Omit<Vehicle, 'id'>>(emptyVehicleForm);

  const filteredShipments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.plate.toLowerCase().includes(q) ||
        s.driverName.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q)
      );
    });
  }, [shipments, statusFilter, search]);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (vehicleFilter !== 'all' && v.status !== vehicleFilter) return false;
      if (!q) return true;
      return (
        v.plate.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.driverName.toLowerCase().includes(q)
      );
    });
  }, [vehicles, vehicleFilter, search]);

  const monthOptions = useMemo(() => {
    const map: Record<string, string> = {};
    MONTHS_2026.forEach((m) => {
      map[m.key] = m.label;
    });
    monthlySheets.forEach((s) => {
      map[s.monthKey] = s.monthLabel;
    });
    return Object.entries(map).map(([key, label]) => ({ key, label }));
  }, [monthlySheets]);

  const monthDataKeys = useMemo(
    () => new Set(monthlySheets.map((s) => s.monthKey)),
    [monthlySheets]
  );

  const monthSheets = useMemo(
    () => monthlySheets.filter((s) => s.monthKey === selectedMonth),
    [monthlySheets, selectedMonth]
  );

  const plateChoices = useMemo(() => {
    const seen: Record<
      string,
      { plate: string; sheet?: MonthlyVehicleSheet; vehicle?: Vehicle; tripCount: number }
    > = {};
    monthSheets.forEach((s) => {
      seen[s.tractorPlate] = {
        plate: s.tractorPlate,
        sheet: s,
        vehicle: vehicles.find((v) => v.plate === s.tractorPlate),
        tripCount: s.trips.length,
      };
    });
    vehicles.forEach((v) => {
      if (!seen[v.plate]) {
        seen[v.plate] = { plate: v.plate, vehicle: v, tripCount: 0 };
      }
    });
    return Object.values(seen);
  }, [monthSheets, vehicles]);

  const selectedPlateSheet = useMemo(
    () =>
      selectedPlate === 'ALL'
        ? null
        : monthSheets.find((s) => s.tractorPlate === selectedPlate) || null,
    [monthSheets, selectedPlate]
  );

  const selectedPlateTrips = useMemo(() => {
    if (!selectedPlateSheet) return [];
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return selectedPlateSheet.trips.filter((tr) => {
      if (fleetPayFilter !== 'all' && tr.paymentStatus !== fleetPayFilter) return false;
      if (!q) return true;
      return (
        tr.firm.toLocaleLowerCase('tr-TR').includes(q) ||
        tr.driver.toLocaleLowerCase('tr-TR').includes(q) ||
        tr.route.toLocaleLowerCase('tr-TR').includes(q) ||
        tr.invoiceNo.toLocaleLowerCase('tr-TR').includes(q) ||
        tr.note.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [selectedPlateSheet, fleetPayFilter, search]);

  const handleToggleMonthlyTripStatus = async (sheetId: string, tripId: string) => {
    if (!onUpdateMonthlySheets) return;
    const next = monthlySheets.map((s) =>
      s.id !== sheetId
        ? s
        : {
            ...s,
            trips: s.trips.map((tr) =>
              tr.id === tripId
                ? {
                    ...tr,
                    paymentStatus:
                      tr.paymentStatus === 'ÖDENDİ' ? ('BEKLİYOR' as const) : ('ÖDENDİ' as const),
                  }
                : tr
            ),
          }
    );
    await onUpdateMonthlySheets(next);
  };

  const openNewVehicleModal = () => {
    setEditingVehicleId(null);
    setVForm(emptyVehicleForm);
    setVehicleModalOpen(true);
  };

  const openEditVehicleModal = (v: Vehicle) => {
    setEditingVehicleId(v.id);
    setVForm({
      plate: v.plate,
      trailerPlate: v.trailerPlate,
      model: v.model,
      year: v.year,
      status: v.status,
      driverName: v.driverName,
      odometerKm: v.odometerKm,
      nextServiceKm: v.nextServiceKm,
      fuelAvgL100: v.fuelAvgL100,
      currentLocation: v.currentLocation,
      assignedRoute: v.assignedRoute,
    });
    setVehicleModalOpen(true);
  };

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingVehicleId) {
      onUpdateVehicle(editingVehicleId, vForm);
    } else {
      onCreateVehicle(vForm);
    }
    setVehicleModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Inner Module Tab Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-2 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <button
            onClick={() => onNavigate('transport-shipments')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeSubRoute === 'transport-shipments'
                ? 'bg-[#0B2147] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            {t.nav.transportShipments}
          </button>
          <button
            onClick={() => onNavigate('transport-fleet')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeSubRoute === 'transport-fleet'
                ? 'bg-[#0B2147] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Truck className="w-4 h-4" />
            {t.nav.transportFleet}
          </button>
          <button
            onClick={() => onNavigate('transport-routes')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeSubRoute === 'transport-routes'
                ? 'bg-[#0B2147] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Map className="w-4 h-4" />
            {t.nav.transportRoutes}
          </button>
          <button
            onClick={() => onNavigate('transport-trio')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <Radio className="w-4 h-4 text-emerald-600" />
            {t.nav.transportTrio}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(activeSubRoute === 'transport-shipments' || activeSubRoute === 'transport-fleet') && (
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2147] text-xs font-bold shadow-sm transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.importExcel}
            </button>
          )}
          <button
            onClick={() => {
              if (activeSubRoute === 'transport-fleet') {
                if (selectedPlateSheet) {
                  exportSheetToExcel(
                    selectedPlateSheet.sheetTitle.slice(0, 28),
                    `ASAV-${selectedPlate}-${selectedMonth}.xlsx`,
                    selectedPlateSheet.trips.map((tr) => {
                      const exp = calcTripExp(tr);
                      return {
                        SEFER: tr.seq,
                        'SEFER TARİHİ': tr.date,
                        'ÇEKİCİ PLAKA': tr.tractorPlate,
                        'DORSE PLAKA': tr.trailerPlate,
                        ŞOFÖR: tr.driver,
                        'NAKLİYE FİRMASI': tr.firm,
                        'FATURA TUTARI (₺)': tr.invoiceAmount,
                        'FATURA NO': tr.invoiceNo,
                        'PLANLANAN ÖDEME': tr.plannedPayDate,
                        'ÖDEME DURUMU': tr.paymentStatus === 'ÖDENDİ' ? 'Ödendi' : 'Bekliyor',
                        'HGS (₺)': tr.hgs,
                        'KOMİSYON (₺)': tr.commission,
                        'HARCIRAH (₺)': tr.allowance,
                        'YAKIT (₺)': tr.fuel,
                        'DİĞER MASRAF (₺)': tr.otherExpense,
                        'TOPLAM GİDER (₺)': exp,
                        'NET SEFER TUTARI (₺)': tr.invoiceAmount - exp,
                        'HİZMET ROTASI': tr.route,
                        'İLETİŞİM NO': tr.phone,
                        'AÇIKLAMA / NOT': tr.note,
                      };
                    })
                  );
                } else {
                  exportSheetToExcel(
                    'Filo Aylık Özet',
                    `ASAV-Filo-${selectedMonth}.xlsx`,
                    filteredVehicles.map((v) => ({
                      Plaka: v.plate,
                      Dorse: v.trailerPlate,
                      'Araç Modeli': v.model,
                      Şoför: v.driverName,
                      Durum: trVehicleStatus(v.status),
                      Konum: v.currentLocation,
                    }))
                  );
                }
              } else {
                exportSheetToExcel(
                  'Seferler',
                  `ASAV-Seferler-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  filteredShipments.map((s) => ({
                    'Sefer No': s.id,
                    Plaka: s.plate,
                    Şoför: s.driverName,
                    Çıkış: s.origin,
                    Varış: s.destination,
                    Yük: s.cargo,
                    'Tonaj (t)': s.weightTons,
                    'İlerleme (%)': s.progressPct,
                    'Navlun (₺)': s.freightAmountTry,
                    Durum: trShipmentStatus(s.status),
                  }))
                );
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {t.exportExcel}
          </button>
          {activeSubRoute === 'transport-fleet' && (
            <button
              onClick={openNewVehicleModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === 'tr' ? 'Yeni Araç Ekle' : 'Add Vehicle'}
            </button>
          )}
          <button
            onClick={onOpenNewShipment}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.dashboard.newShipmentBtn}
          </button>
        </div>
      </div>

      {/* Sub-view 1: Active Shipments */}
      {activeSubRoute === 'transport-shipments' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'in_transit', 'customs', 'delayed', 'loading', 'delivered'] as const).map(
                (st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                      statusFilter === st
                        ? 'bg-[#0B2147] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'all' ? t.dashboard.allStatuses : t.status[st]}
                  </button>
                )
              )}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'tr' ? 'Sefer no, plaka, şoför...' : 'Shipment, plate, driver...'}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2147]"
              />
            </div>
          </div>

          {/* Mobile Shipment Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredShipments.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  {lang === 'tr' ? 'Henüz kayıtlı sefer bulunmuyor.' : 'No shipments recorded yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2147] text-white text-xs font-bold"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t.importExcel}
                </button>
              </div>
            ) : (
              filteredShipments.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectShipment(s)}
                  className="w-full text-left p-4 hover:bg-slate-50 active:bg-slate-100 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0B2147]">{s.id}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="text-xs font-bold text-slate-900">
                    {s.origin} → {s.destination}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      <strong className="text-slate-800">{s.plate}</strong> · {s.driverName}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatTry(s.freightAmountTry)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          s.status === 'delayed' ? 'bg-[#C41E3A]' : 'bg-[#0B2147]'
                        }`}
                        style={{ width: `${s.progressPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold tabular-nums">%{s.progressPct}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t.tables.shipmentId}</th>
                  <th className="py-3 px-4">{t.tables.vehicleDriver}</th>
                  <th className="py-3 px-4">{t.tables.route}</th>
                  <th className="py-3 px-4">{t.tables.cargo}</th>
                  <th className="py-3 px-4">{t.tables.progress}</th>
                  <th className="py-3 px-4">{t.tables.eta}</th>
                  <th className="py-3 px-4">{t.tables.amount}</th>
                  <th className="py-3 px-4">{t.tables.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredShipments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-xs text-slate-400">
                      {lang === 'tr' ? 'Henüz kayıtlı sefer bulunmuyor.' : 'No shipments recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredShipments.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => onSelectShipment(s)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-[#0B2147]">{s.id}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{s.plate}</div>
                        <div className="text-[11px] text-slate-500">
                          {s.driverName} · {s.tractorModel}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {s.origin} → {s.destination}
                        <div className="text-[11px] font-normal text-slate-500 tabular-nums">
                          {s.distanceKm} km
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800 font-medium">{s.cargo}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">{s.weightTons} ton</div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[115px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                s.status === 'delayed' ? 'bg-[#C41E3A]' : 'bg-[#0B2147]'
                              }`}
                              style={{ width: `${s.progressPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold tabular-nums">
                            %{s.progressPct}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">{s.eta}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatTry(s.freightAmountTry)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-view 2: Fleet & Vehicles (Ay & Plaka Bazlı Aylık Operasyon Listesi) */}
      {activeSubRoute === 'transport-fleet' && (
        <div className="space-y-4">
          {/* Month & Plate Selector Bar */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2147]">
                  <Calendar className="w-4 h-4 text-[#A81B33]" />
                  {lang === 'tr' ? 'Ay Seçimi:' : 'Month:'}
                </span>
                <select
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setFleetPayFilter('all');
                  }}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-[#0B2147] bg-white"
                >
                  {monthOptions.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                      {monthDataKeys.has(m.key) ? ' ✓' : ''}
                    </option>
                  ))}
                </select>
                {Array.from(monthDataKeys).map((mk) => {
                  const lbl = monthOptions.find((m) => m.key === mk)?.label || mk;
                  return (
                    <button
                      key={mk}
                      type="button"
                      onClick={() => setSelectedMonth(mk)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        selectedMonth === mk
                          ? 'bg-[#0B2147] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    selectedPlate === 'ALL'
                      ? 'Plaka, model, şoför...'
                      : 'Firma, rota, fatura no, not...'
                  }
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2147]"
                />
              </div>
            </div>

            {/* Plate Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar border-t border-slate-100 pt-2.5">
              <span className="text-[11px] font-bold text-slate-500 mr-1 shrink-0">
                {lang === 'tr' ? 'Plaka:' : 'Plate:'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedPlate('ALL');
                  setFleetPayFilter('all');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                  selectedPlate === 'ALL'
                    ? 'bg-[#0B2147] text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {lang === 'tr' ? 'Tümü (Filo Özeti)' : 'All (Fleet Summary)'}
              </button>
              {plateChoices.map((pc) => (
                <button
                  key={pc.plate}
                  type="button"
                  onClick={() => {
                    setSelectedPlate(pc.plate);
                    setFleetPayFilter('all');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                    selectedPlate === pc.plate
                      ? 'bg-[#A81B33] text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <span>{pc.plate}</span>
                  {pc.tripCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                        selectedPlate === pc.plate
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-slate-600'
                      }`}
                    >
                      {pc.tripCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* CASE A: Specific Plate Selected -> Show Full Monthly Excel Table */}
          {selectedPlate !== 'ALL' && (
            <div className="space-y-4">
              {selectedPlateSheet ? (
                (() => {
                  const trips = selectedPlateSheet.trips;
                  const totalInv = trips.reduce((a, b) => a + (b.invoiceAmount || 0), 0);
                  const collected = trips
                    .filter((tr) => tr.paymentStatus === 'ÖDENDİ')
                    .reduce((a, b) => a + (b.invoiceAmount || 0), 0);
                  const pending = totalInv - collected;
                  const hgsSum = trips.reduce((a, b) => a + (b.hgs || 0), 0);
                  const komSum = trips.reduce((a, b) => a + (b.commission || 0), 0);
                  const harcSum = trips.reduce((a, b) => a + (b.allowance || 0), 0);
                  const fuelSum = trips.reduce((a, b) => a + (b.fuel || 0), 0);
                  const otherSum = trips.reduce((a, b) => a + (b.otherExpense || 0), 0);
                  const totalExp = hgsSum + komSum + harcSum + fuelSum + otherSum;
                  const netSum = totalInv - totalExp;
                  const matchedVehicle = vehicles.find((v) => v.plate === selectedPlate);

                  return (
                    <>
                      <div className="bg-[#0B2147] text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold flex items-center gap-2">
                            <Truck className="w-4 h-4 text-emerald-400" />
                            {selectedPlateSheet.monthLabel} · {selectedPlate} AYLIK OPERASYON DÖKÜMÜ
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Dorse: <strong className="text-white">{selectedPlateSheet.trailerPlate || '—'}</strong> ·
                            Şoför: <strong className="text-white">{selectedPlateSheet.defaultDriver || '—'}</strong> ·
                            Toplam Sefer: <strong className="text-white">{trips.length}</strong>
                          </div>
                        </div>
                        {matchedVehicle && (
                          <button
                            type="button"
                            onClick={() => openEditVehicleModal(matchedVehicle)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Araç Bilgisi Düzenle
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">TOPLAM SEFER</div>
                          <div className="text-lg font-extrabold text-[#0B2147] mt-1 tabular-nums">{trips.length}</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">TOPLAM FATURA</div>
                          <div className="text-lg font-extrabold text-slate-900 mt-1 tabular-nums">{formatTry(totalInv)}</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">TAHSİL EDİLEN</div>
                          <div className="text-lg font-extrabold text-emerald-700 mt-1 tabular-nums">{formatTry(collected)}</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">BEKLEYEN ALACAK</div>
                          <div className="text-lg font-extrabold text-amber-700 mt-1 tabular-nums">{formatTry(pending)}</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">NET KAZANÇ</div>
                          <div className={`text-lg font-extrabold mt-1 tabular-nums ${netSum >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                            {formatTry(netSum)}
                          </div>
                          <div className="text-[10px] text-slate-400">Gider: {formatTry(totalExp)}</div>
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {(['all', 'ÖDENDİ', 'BEKLİYOR'] as const).map((stKey) => (
                              <button
                                key={stKey}
                                type="button"
                                onClick={() => setFleetPayFilter(stKey)}
                                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                                  fleetPayFilter === stKey
                                    ? 'bg-[#0B2147] text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {stKey === 'all' ? 'Tümü' : stKey}
                              </button>
                            ))}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {selectedPlateTrips.length} / {trips.length} sefer gösteriliyor
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-[11.5px]">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">SEFER</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">TARİH</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">ÇEKİCİ</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">DORSE</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">ŞOFÖR</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">NAKLİYE FİRMASI</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">FATURA TUTARI</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">FATURA NO</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">PLAN. ÖDEME</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">VADE UYARISI</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">DURUM</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">HGS</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">KOMİSYON</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">HARCIRAH</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">YAKIT</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">DİĞER</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">TOP. GİDER</th>
                                <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">NET TUTAR</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">HİZMET ROTASI</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">İLETİŞİM NO</th>
                                <th className="py-2 px-2.5 font-bold whitespace-nowrap">NOT</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {selectedPlateTrips.map((tr) => {
                                const exp = calcTripExp(tr);
                                const net = (tr.invoiceAmount || 0) - exp;
                                const badge = getDueBadge(tr);
                                return (
                                  <tr key={tr.id} className="hover:bg-slate-50">
                                    <td className="py-2 px-2.5 font-bold text-[#0B2147] tabular-nums">{tr.seq}</td>
                                    <td className="py-2 px-2.5 whitespace-nowrap">{tr.date || '—'}</td>
                                    <td className="py-2 px-2.5 font-semibold whitespace-nowrap">{tr.tractorPlate}</td>
                                    <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">{tr.trailerPlate || '—'}</td>
                                    <td className="py-2 px-2.5 whitespace-nowrap">{tr.driver}</td>
                                    <td className="py-2 px-2.5 font-bold text-slate-900 whitespace-nowrap">{tr.firm}</td>
                                    <td className="py-2 px-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                                      {formatTry(tr.invoiceAmount)}
                                    </td>
                                    <td className="py-2 px-2.5 font-mono text-[11px] whitespace-nowrap">{tr.invoiceNo || '—'}</td>
                                    <td className="py-2 px-2.5 whitespace-nowrap">{tr.plannedPayDate || '—'}</td>
                                    <td className="py-2 px-2.5 whitespace-nowrap">
                                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>
                                        {badge.label}
                                      </span>
                                    </td>
                                    <td className="py-2 px-2.5 whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleMonthlyTripStatus(selectedPlateSheet.id, tr.id)}
                                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                                          tr.paymentStatus === 'ÖDENDİ'
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                        }`}
                                      >
                                        {tr.paymentStatus}
                                      </button>
                                    </td>
                                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">{tr.hgs ? formatTry(tr.hgs) : '—'}</td>
                                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">{tr.commission ? formatTry(tr.commission) : '—'}</td>
                                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">{tr.allowance ? formatTry(tr.allowance) : '—'}</td>
                                    <td className="py-2 px-2.5 text-right font-semibold text-amber-800 tabular-nums whitespace-nowrap">{tr.fuel ? formatTry(tr.fuel) : '—'}</td>
                                    <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">{tr.otherExpense ? formatTry(tr.otherExpense) : '—'}</td>
                                    <td className="py-2 px-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{formatTry(exp)}</td>
                                    <td className={`py-2 px-2.5 text-right font-bold tabular-nums whitespace-nowrap ${net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                                      {formatTry(net)}
                                    </td>
                                    <td className="py-2 px-2.5 font-medium whitespace-nowrap">{tr.route || '—'}</td>
                                    <td className="py-2 px-2.5 whitespace-nowrap">{tr.phone || '—'}</td>
                                    <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">{tr.note || '—'}</td>
                                  </tr>
                                );
                              })}
                              <tr className="bg-[#0B2147]/5 font-bold border-t-2 border-[#0B2147]/20">
                                <td className="py-2.5 px-2.5 text-[#0B2147]" colSpan={6}>
                                  TOPLAM ({trips.length} Sefer)
                                </td>
                                <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">{formatTry(totalInv)}</td>
                                <td colSpan={4} />
                                <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">{formatTry(hgsSum)}</td>
                                <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">{formatTry(komSum)}</td>
                                <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">{formatTry(harcSum)}</td>
                                <td className="py-2.5 px-2.5 text-right text-amber-800 tabular-nums whitespace-nowrap">{formatTry(fuelSum)}</td>
                                <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">{formatTry(otherSum)}</td>
                                <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">{formatTry(totalExp)}</td>
                                <td className={`py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap ${netSum >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                                  {formatTry(netSum)}
                                </td>
                                <td colSpan={3} />
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  );
                })()
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
                  <p className="text-sm font-bold text-[#0B2147]">
                    {monthOptions.find((m) => m.key === selectedMonth)?.label || selectedMonth} · {selectedPlate}
                  </p>
                  <p className="text-xs text-slate-500">
                    {lang === 'tr'
                      ? 'Seçilen ay ve plaka için kayıtlı sefer hareketi bulunmuyor.'
                      : 'No monthly trip records found for this month and plate.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* CASE B: ALL Selected -> Monthly Fleet Summary + Registered Plates */}
          {selectedPlate === 'ALL' && (
            <div className="space-y-4">
              {monthSheets.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-bold text-[#0B2147]">
                      {monthOptions.find((m) => m.key === selectedMonth)?.label || selectedMonth} · ARAÇ BAZLI AYLIK FİLO ÖZETİ
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Sefer detayları için plakaya tıklayın
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 px-3 font-bold">ÇEKİCİ PLAKA</th>
                          <th className="py-2.5 px-3 font-bold">DORSE PLAKA</th>
                          <th className="py-2.5 px-3 font-bold">ŞOFÖR</th>
                          <th className="py-2.5 px-3 font-bold text-right">SEFER</th>
                          <th className="py-2.5 px-3 font-bold text-right">TOPLAM FATURA</th>
                          <th className="py-2.5 px-3 font-bold text-right">TAHSİL EDİLEN</th>
                          <th className="py-2.5 px-3 font-bold text-right">BEKLEYEN ALACAK</th>
                          <th className="py-2.5 px-3 font-bold text-right">TOPLAM GİDER</th>
                          <th className="py-2.5 px-3 font-bold text-right">NET KAZANÇ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {monthSheets.map((s) => {
                          const inv = s.trips.reduce((a, b) => a + (b.invoiceAmount || 0), 0);
                          const col = s.trips
                            .filter((tr) => tr.paymentStatus === 'ÖDENDİ')
                            .reduce((a, b) => a + (b.invoiceAmount || 0), 0);
                          const exp = s.trips.reduce((a, b) => a + calcTripExp(b), 0);
                          const net = inv - exp;
                          return (
                            <tr
                              key={s.id}
                              onClick={() => setSelectedPlate(s.tractorPlate)}
                              className="hover:bg-slate-50 cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 px-3 font-bold text-[#0B2147]">{s.tractorPlate}</td>
                              <td className="py-2.5 px-3 text-slate-600">{s.trailerPlate || '—'}</td>
                              <td className="py-2.5 px-3 font-medium">{s.defaultDriver || '—'}</td>
                              <td className="py-2.5 px-3 text-right font-bold tabular-nums">{s.trips.length}</td>
                              <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{formatTry(inv)}</td>
                              <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 tabular-nums">{formatTry(col)}</td>
                              <td className="py-2.5 px-3 text-right font-semibold text-amber-700 tabular-nums">{formatTry(inv - col)}</td>
                              <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{formatTry(exp)}</td>
                              <td className={`py-2.5 px-3 text-right font-bold tabular-nums ${net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                                {formatTry(net)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Registered Fleet Plates Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'on_road', 'loading', 'maintenance', 'idle'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setVehicleFilter(st)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                          vehicleFilter === st
                            ? 'bg-[#0B2147] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {st === 'all' ? t.dashboard.allStatuses : t.status[st]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile Fleet Cards */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredVehicles.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      {lang === 'tr' ? 'Henüz kayıtlı araç bulunmuyor.' : 'No vehicles recorded yet.'}
                    </div>
                  ) : (
                    filteredVehicles.map((v) => (
                      <div key={v.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPlate(v.plate)}
                            className="text-left"
                          >
                            <div className="text-sm font-extrabold text-[#0B2147] underline decoration-slate-300">
                              {v.plate}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {v.model} · {v.driverName}
                            </div>
                          </button>
                          <StatusBadge status={v.status} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span>{v.currentLocation}</span>
                          <button
                            onClick={() => openEditVehicleModal(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold"
                          >
                            <Pencil className="w-3 h-3" />
                            {t.edit}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">{t.tables.plate}</th>
                        <th className="py-3 px-4">{t.tables.model}</th>
                        <th className="py-3 px-4">{t.tables.location}</th>
                        <th className="py-3 px-4">{t.tables.odometer}</th>
                        <th className="py-3 px-4">{t.tables.nextService}</th>
                        <th className="py-3 px-4">{t.tables.fuelAvg}</th>
                        <th className="py-3 px-4">{t.tables.status}</th>
                        <th className="py-3 px-4">{t.tables.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredVehicles.map((v) => {
                        const kmToService = Math.max(0, v.nextServiceKm - v.odometerKm);
                        const serviceUrgent = kmToService <= 3000;
                        return (
                          <tr key={v.id} className="hover:bg-slate-50">
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => setSelectedPlate(v.plate)}
                                className="font-bold text-[#0B2147] hover:underline text-left"
                              >
                                {v.plate}
                              </button>
                              <div className="text-[11px] text-slate-500">
                                Dorse: {v.trailerPlate} · {v.driverName}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-900">{v.model}</div>
                              <div className="text-[11px] text-slate-500">{v.year}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-slate-800 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#A81B33]" />
                                {v.currentLocation}
                              </div>
                              <div className="text-[11px] text-slate-500">{v.assignedRoute}</div>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums">
                              {v.odometerKm.toLocaleString('tr-TR')} km
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`font-semibold tabular-nums ${
                                  serviceUrgent ? 'text-[#C41E3A]' : 'text-slate-700'
                                }`}
                              >
                                {kmToService === 0
                                  ? lang === 'tr'
                                    ? 'Bakım Zamanı'
                                    : 'Service Due'
                                  : `${kmToService.toLocaleString('tr-TR')} km`}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 tabular-nums">
                                <Gauge className="w-3.5 h-3.5 text-slate-400" />
                                {v.fuelAvgL100} L
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <StatusBadge status={v.status} />
                            </td>
                            <td className="py-3.5 px-4">
                              <button
                                onClick={() => openEditVehicleModal(v)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#0B2147] text-slate-700 hover:text-white text-[11px] font-semibold transition-colors"
                              >
                                <Pencil className="w-3 h-3" />
                                {t.edit}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 3: Routes & Corridor Map */}
      {activeSubRoute === 'transport-routes' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 bg-[#0B2147] text-white rounded-xl p-5 shadow-md border border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold">
                  {lang === 'tr'
                    ? 'ASAV Sakarya Hub · Türkiye & Avrupa Lojistik Koridorları'
                    : 'ASAV Sakarya Hub · Turkey & Europe Logistics Corridors'}
                </h3>
                <p className="text-xs text-slate-300">
                  {lang === 'tr'
                    ? 'Aktif hatlar üzerine gelerek sefer yoğunluğunu inceleyin'
                    : 'Hover over active corridors to inspect live truck volume'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-[#C41E3A] text-[11px] font-bold">
                {vehicles.filter((v) => v.status === 'on_road').length}{' '}
                {lang === 'tr' ? 'Aktif Çekici' : 'Active Units'}
              </span>
            </div>

            <div className="relative bg-[#071633] rounded-xl border border-white/10 p-2 overflow-hidden">
              <svg viewBox="0 0 680 360" className="w-full h-auto">
                <defs>
                  <pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse">
                    <path
                      d="M 34 0 L 0 0 0 34"
                      fill="none"
                      stroke="rgba(255,255,255,0.05)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="680" height="360" fill="url(#grid)" />
                <path
                  d="M 60 40 L 230 35 L 285 95 L 330 140 L 260 175 L 180 155 L 95 120 Z"
                  fill="rgba(255,255,255,0.06)"
                  stroke="rgba(255,255,255,0.12)"
                />
                <path
                  d="M 310 155 L 620 145 L 635 280 L 555 325 L 325 305 L 295 230 Z"
                  fill="rgba(255,255,255,0.08)"
                  stroke="rgba(255,255,255,0.16)"
                />
                {corridors.map((c) => {
                  const [x1, y1] = c.fromCoords;
                  const [x2, y2] = c.toCoords;
                  const cx = (x1 + x2) / 2;
                  const cy = Math.min(y1, y2) - 28;
                  const isHovered = hoveredCorridor === c.id;
                  return (
                    <g
                      key={c.id}
                      onMouseEnter={() => setHoveredCorridor(c.id)}
                      onMouseLeave={() => setHoveredCorridor(null)}
                      className="cursor-pointer"
                    >
                      <path
                        d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                        fill="none"
                        stroke={isHovered ? '#F87171' : '#38BDF8'}
                        strokeWidth={isHovered ? 4 : 2.2}
                        strokeDasharray="6 4"
                      />
                      <circle cx={x2} cy={y2} r={isHovered ? 7 : 5} fill="#C41E3A" stroke="#fff" strokeWidth="1.5" />
                      <text
                        x={x2}
                        y={c.id === 'RC-1' ? y2 + 16 : y2 - 11}
                        textAnchor="middle"
                        fill="#E2E8F0"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        {c.destination} ({c.activeTrucks})
                      </text>
                    </g>
                  );
                })}
                <circle cx={425} cy={175} r={14} fill="rgba(196,30,58,0.28)" />
                <circle cx={425} cy={175} r={7} fill="#C41E3A" stroke="#FFFFFF" strokeWidth="2" />
                <text x={425} y={199} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800">
                  SAKARYA HUB
                </text>
              </svg>
            </div>
          </div>

          <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'tr' ? 'Hat Bazlı Sefer Performansı' : 'Corridor Performance'}
            </h3>
            <div className="space-y-2.5">
              {corridors.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {lang === 'tr'
                    ? 'Henüz kayıtlı hat / koridor verisi bulunmuyor.'
                    : 'No corridor data recorded yet.'}
                </div>
              ) : (
                corridors.map((c) => (
                  <div
                    key={c.id}
                    onMouseEnter={() => setHoveredCorridor(c.id)}
                    onMouseLeave={() => setHoveredCorridor(null)}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      hoveredCorridor === c.id
                        ? 'border-[#0B2147] bg-slate-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0B2147]">{c.name}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 tabular-nums">
                        %{c.onTimePct} {lang === 'tr' ? 'Zamanında' : 'On-Time'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      {c.origin} → {c.destination} · {c.distanceKm} km (~{c.avgTransitHours} sa)
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>
                        {lang === 'tr' ? 'Yoldaki Araç:' : 'Active Trucks:'}{' '}
                        <strong className="text-slate-800">{c.activeTrucks}</strong>
                      </span>
                      <span>
                        {lang === 'tr' ? 'Haftalık Sefer:' : 'Weekly Trips:'}{' '}
                        <strong className="text-slate-800">{c.weeklyTrips}</strong>
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vehicle Add/Edit Modal */}
      <Modal
        open={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        title={
          editingVehicleId
            ? `${t.edit}: ${vForm.plate}`
            : lang === 'tr'
            ? 'Yeni Araç Ekle'
            : 'Add New Vehicle'
        }
      >
        <form onSubmit={handleSaveVehicle} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Çekici Plaka</label>
              <input
                type="text"
                required
                placeholder="54 ABC 123"
                value={vForm.plate}
                onChange={(e) => setVForm({ ...vForm, plate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Dorse Plaka</label>
              <input
                type="text"
                placeholder="54 DR 123"
                value={vForm.trailerPlate}
                onChange={(e) => setVForm({ ...vForm, trailerPlate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.model}</label>
              <input
                type="text"
                required
                placeholder="DAF XG 480 FT"
                value={vForm.model}
                onChange={(e) => setVForm({ ...vForm, model: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.status}</label>
              <select
                value={vForm.status}
                onChange={(e) => setVForm({ ...vForm, status: e.target.value as VehicleStatus })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="on_road">{t.status.on_road}</option>
                <option value="loading">{t.status.loading}</option>
                <option value="maintenance">{t.status.maintenance}</option>
                <option value="idle">{t.status.idle}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.categories.driver}</label>
              <input
                type="text"
                required
                value={vForm.driverName}
                onChange={(e) => setVForm({ ...vForm, driverName: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.location}</label>
              <input
                type="text"
                required
                value={vForm.currentLocation}
                onChange={(e) => setVForm({ ...vForm, currentLocation: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.odometer}</label>
              <input
                type="number"
                value={vForm.odometerKm}
                onChange={(e) => setVForm({ ...vForm, odometerKm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.fuelAvg} (L)</label>
              <input
                type="number"
                step="0.1"
                value={vForm.fuelAvgL100}
                onChange={(e) => setVForm({ ...vForm, fuelAvgL100: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingVehicleId ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteVehicle(editingVehicleId);
                  setVehicleModalOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.delete}
              </button>
            ) : (
              <span />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setVehicleModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white font-bold"
              >
                {t.actions.save}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ExcelImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity={activeSubRoute === 'transport-fleet' ? 'vehicles' : 'shipments'}
        title={
          activeSubRoute === 'transport-fleet'
            ? `${t.importExcel} · ${t.nav.transportFleet}`
            : `${t.importExcel} · ${t.nav.transportShipments}`
        }
        onImport={async (items, mode) => {
          if (activeSubRoute === 'transport-fleet') {
            await onImportVehicles(items as Vehicle[], mode);
          } else {
            await onImportShipments(items as Shipment[], mode);
          }
        }}
      />
    </div>
  );
};
