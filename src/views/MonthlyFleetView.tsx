import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Truck,
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Fuel,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Calendar,
} from 'lucide-react';
import {
  FirmDirectoryEntry,
  FuelKmLog,
  MonthlyTripRow,
  MonthlyVehicleSheet,
} from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { Modal } from '../components/common/Modal';
import { exportSheetToExcel } from '../utils/excel';

interface MonthlyFleetViewProps {
  sheets: MonthlyVehicleSheet[];
  firmDirectory: FirmDirectoryEntry[];
  onUpdateSheets: (next: MonthlyVehicleSheet[]) => Promise<void>;
  onUpdateFirmDirectory: (next: FirmDirectoryEntry[]) => Promise<void>;
}

const TODAY_REF = new Date('2026-12-02T00:00:00Z');

function parseTrDate(ddmmyyyy: string): Date | null {
  const m = ddmmyyyy.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
}

function computeDueBadge(trip: MonthlyTripRow): {
  label: string;
  isOverdue: boolean;
  cls: string;
} {
  if (trip.paymentStatus === 'ÖDENDİ') {
    return {
      label: '✔ ÖDENDİ',
      isOverdue: false,
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  const d = parseTrDate(trip.plannedPayDate);
  if (!d) {
    return {
      label: '⏳ BEKLİYOR',
      isOverdue: false,
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  const diff = Math.round((d.getTime() - TODAY_REF.getTime()) / (24 * 3600 * 1000));
  if (diff < 0) {
    return {
      label: `⚠️ ${Math.abs(diff)} gün gecikti`,
      isOverdue: true,
      cls: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (diff <= 3) {
    return {
      label: diff === 0 ? '⏳ BUGÜN VADE' : `⏳ ${diff} GÜN KALDI`,
      isOverdue: false,
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: `🗓️ ${diff} gün var`,
    isOverdue: false,
    cls: 'bg-sky-50 text-sky-700 border-sky-200',
  };
}

function calcTripExpense(t: MonthlyTripRow): number {
  return (t.hgs || 0) + (t.commission || 0) + (t.allowance || 0) + (t.fuel || 0) + (t.otherExpense || 0);
}

function calcSheetStats(sheet: MonthlyVehicleSheet) {
  let totalInvoice = 0;
  let collected = 0;
  let pending = 0;
  let overdue = 0;
  let totalExpense = 0;
  let hgs = 0;
  let commission = 0;
  let allowance = 0;
  let fuel = 0;
  let otherExpense = 0;

  sheet.trips.forEach((t) => {
    const exp = calcTripExpense(t);
    totalInvoice += t.invoiceAmount || 0;
    totalExpense += exp;
    hgs += t.hgs || 0;
    commission += t.commission || 0;
    allowance += t.allowance || 0;
    fuel += t.fuel || 0;
    otherExpense += t.otherExpense || 0;

    if (t.paymentStatus === 'ÖDENDİ') {
      collected += t.invoiceAmount || 0;
    } else {
      pending += t.invoiceAmount || 0;
      if (computeDueBadge(t).isOverdue) {
        overdue += t.invoiceAmount || 0;
      }
    }
  });

  return {
    tripCount: sheet.trips.length,
    totalInvoice,
    collected,
    pending,
    overdue,
    totalExpense,
    netProfit: totalInvoice - totalExpense,
    hgs,
    commission,
    allowance,
    fuel,
    otherExpense,
  };
}

const emptyTripForm: Omit<MonthlyTripRow, 'id'> = {
  seq: 1,
  date: '',
  tractorPlate: '',
  trailerPlate: '',
  driver: '',
  firm: '',
  invoiceAmount: 0,
  invoiceNo: '',
  plannedPayDate: '',
  paymentStatus: 'BEKLİYOR',
  hgs: 0,
  commission: 0,
  allowance: 0,
  fuel: 0,
  otherExpense: 0,
  route: '',
  phone: '',
  note: '',
};

const emptyFuelForm: Omit<FuelKmLog, 'id'> = {
  date: '',
  startKm: 0,
  endKm: 0,
  startTankL: 0,
  endTankL: 0,
  fuelUsedL: 0,
  fuelAmountTry: 0,
  station: '',
  note: '',
};

export const MonthlyFleetView: React.FC<MonthlyFleetViewProps> = ({
  sheets,
  firmDirectory,
  onUpdateSheets,
  onUpdateFirmDirectory,
}) => {
  const { lang } = useLanguage();

  const months = useMemo(() => {
    const seen = new Map<string, string>();
    sheets.forEach((s) => seen.set(s.monthKey, s.monthLabel));
    if (seen.size === 0) seen.set('2026-11', 'Kasım 2026');
    return Array.from(seen.entries()).map(([key, label]) => ({ key, label }));
  }, [sheets]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => months[0]?.key || '2026-11');
  const [activeTab, setActiveTab] = useState<'summary' | 'firms' | string>('summary');
  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState<'all' | 'ÖDENDİ' | 'BEKLİYOR'>('all');

  // Trip modal
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [tripForm, setTripForm] = useState<Omit<MonthlyTripRow, 'id'>>(emptyTripForm);

  // Fuel KM modal
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [fuelForm, setFuelForm] = useState<Omit<FuelKmLog, 'id'>>(emptyFuelForm);

  // New Sheet modal
  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [newSheetForm, setNewSheetForm] = useState({
    monthKey: '2026-12',
    monthLabel: 'Aralık 2026',
    sheetTitle: '',
    tractorPlate: '',
    trailerPlate: '',
    defaultDriver: '',
  });

  // Firm modal
  const [firmModalOpen, setFirmModalOpen] = useState(false);
  const [editingFirmId, setEditingFirmId] = useState<string | null>(null);
  const [firmForm, setFirmForm] = useState({ name: '', phone: '', defaultTermDays: '' });

  const monthSheets = useMemo(
    () => sheets.filter((s) => s.monthKey === selectedMonth),
    [sheets, selectedMonth]
  );

  const activeVehicleSheet = useMemo(
    () => monthSheets.find((s) => s.id === activeTab) || null,
    [monthSheets, activeTab]
  );

  const fleetTotals = useMemo(() => {
    return monthSheets.reduce(
      (acc, s) => {
        const st = calcSheetStats(s);
        acc.tripCount += st.tripCount;
        acc.totalInvoice += st.totalInvoice;
        acc.collected += st.collected;
        acc.pending += st.pending;
        acc.overdue += st.overdue;
        acc.totalExpense += st.totalExpense;
        acc.netProfit += st.netProfit;
        return acc;
      },
      {
        tripCount: 0,
        totalInvoice: 0,
        collected: 0,
        pending: 0,
        overdue: 0,
        totalExpense: 0,
        netProfit: 0,
      }
    );
  }, [monthSheets]);

  const filteredTrips = useMemo(() => {
    if (!activeVehicleSheet) return [];
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return activeVehicleSheet.trips.filter((t) => {
      if (payFilter !== 'all' && t.paymentStatus !== payFilter) return false;
      if (!q) return true;
      return (
        t.firm.toLocaleLowerCase('tr-TR').includes(q) ||
        t.driver.toLocaleLowerCase('tr-TR').includes(q) ||
        t.route.toLocaleLowerCase('tr-TR').includes(q) ||
        t.invoiceNo.toLocaleLowerCase('tr-TR').includes(q) ||
        t.note.toLocaleLowerCase('tr-TR').includes(q) ||
        t.tractorPlate.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [activeVehicleSheet, search, payFilter]);

  const aggregatedFirms = useMemo(() => {
    const map = new Map<
      string,
      {
        id?: string;
        no: number;
        name: string;
        phone: string;
        defaultTermDays: string;
        tripCount: number;
        totalInvoice: number;
        pending: number;
      }
    >();

    firmDirectory.forEach((f, idx) => {
      const key = f.name.trim().toUpperCase();
      map.set(key, {
        id: f.id,
        no: f.no || idx + 1,
        name: f.name,
        phone: f.phone || '',
        defaultTermDays: f.defaultTermDays || '',
        tripCount: 0,
        totalInvoice: 0,
        pending: 0,
      });
    });

    monthSheets.forEach((s) => {
      s.trips.forEach((t) => {
        const name = t.firm.trim();
        if (!name) return;
        const key = name.toUpperCase();
        const existing = map.get(key) || {
          no: map.size + 1,
          name,
          phone: t.phone || '',
          defaultTermDays: '',
          tripCount: 0,
          totalInvoice: 0,
          pending: 0,
        };
        existing.tripCount += 1;
        existing.totalInvoice += t.invoiceAmount || 0;
        if (t.paymentStatus !== 'ÖDENDİ') {
          existing.pending += t.invoiceAmount || 0;
        }
        if (!existing.phone && t.phone) existing.phone = t.phone;
        map.set(key, existing);
      });
    });

    const q = search.trim().toLocaleLowerCase('tr-TR');
    return Array.from(map.values())
      .sort((a, b) => a.no - b.no)
      .filter((f) => !q || f.name.toLocaleLowerCase('tr-TR').includes(q) || f.phone.includes(q));
  }, [firmDirectory, monthSheets, search]);

  const handleToggleTripStatus = async (sheetId: string, tripId: string) => {
    const next = sheets.map((s) => {
      if (s.id !== sheetId) return s;
      return {
        ...s,
        trips: s.trips.map((t) =>
          t.id === tripId
            ? { ...t, paymentStatus: t.paymentStatus === 'ÖDENDİ' ? ('BEKLİYOR' as const) : ('ÖDENDİ' as const) }
            : t
        ),
      };
    });
    await onUpdateSheets(next);
  };

  const openAddTrip = () => {
    if (!activeVehicleSheet) return;
    setEditingTripId(null);
    setTripForm({
      ...emptyTripForm,
      seq: activeVehicleSheet.trips.length + 1,
      date: new Date().toLocaleDateString('tr-TR'),
      tractorPlate: activeVehicleSheet.tractorPlate,
      trailerPlate: activeVehicleSheet.trailerPlate,
      driver: activeVehicleSheet.defaultDriver,
    });
    setTripModalOpen(true);
  };

  const openEditTrip = (t: MonthlyTripRow) => {
    setEditingTripId(t.id);
    const { id: _id, ...rest } = t;
    setTripForm(rest);
    setTripModalOpen(true);
  };

  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVehicleSheet) return;
    const next = sheets.map((s) => {
      if (s.id !== activeVehicleSheet.id) return s;
      if (editingTripId) {
        return {
          ...s,
          trips: s.trips.map((t) => (t.id === editingTripId ? { ...tripForm, id: t.id } : t)),
        };
      }
      const created: MonthlyTripRow = {
        ...tripForm,
        id: `TRP-${Date.now()}`,
      };
      return { ...s, trips: [...s.trips, created] };
    });
    await onUpdateSheets(next);
    setTripModalOpen(false);
  };

  const handleDeleteTrip = async (sheetId: string, tripId: string) => {
    const next = sheets.map((s) =>
      s.id === sheetId ? { ...s, trips: s.trips.filter((t) => t.id !== tripId) } : s
    );
    await onUpdateSheets(next);
  };

  const handleSaveFuelLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVehicleSheet) return;
    const used =
      fuelForm.fuelUsedL > 0
        ? fuelForm.fuelUsedL
        : Math.max(0, fuelForm.startTankL - fuelForm.endTankL);
    const created: FuelKmLog = {
      ...fuelForm,
      fuelUsedL: used,
      id: `FKM-${Date.now()}`,
    };
    const next = sheets.map((s) =>
      s.id === activeVehicleSheet.id ? { ...s, fuelLogs: [...s.fuelLogs, created] } : s
    );
    await onUpdateSheets(next);
    setFuelModalOpen(false);
  };

  const handleDeleteFuelLog = async (sheetId: string, logId: string) => {
    const next = sheets.map((s) =>
      s.id === sheetId ? { ...s, fuelLogs: s.fuelLogs.filter((l) => l.id !== logId) } : s
    );
    await onUpdateSheets(next);
  };

  const handleCreateSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const plate = newSheetForm.tractorPlate.trim().toUpperCase();
    if (!plate) return;
    const created: MonthlyVehicleSheet = {
      id: `ms-${newSheetForm.monthKey}-${plate.replace(/\s+/g, '')}-${Date.now()}`,
      monthKey: newSheetForm.monthKey,
      monthLabel: newSheetForm.monthLabel.trim() || newSheetForm.monthKey,
      sheetTitle: newSheetForm.sheetTitle.trim() || plate,
      tractorPlate: plate,
      trailerPlate: newSheetForm.trailerPlate.trim().toUpperCase(),
      defaultDriver: newSheetForm.defaultDriver.trim().toUpperCase(),
      trips: [],
      fuelLogs: [],
    };
    await onUpdateSheets([...sheets, created]);
    setSelectedMonth(created.monthKey);
    setActiveTab(created.id);
    setNewSheetOpen(false);
  };

  const handleSaveFirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = firmForm.name.trim();
    if (!cleanName) return;
    if (editingFirmId) {
      await onUpdateFirmDirectory(
        firmDirectory.map((f) =>
          f.id === editingFirmId
            ? {
                ...f,
                name: cleanName,
                phone: firmForm.phone.trim(),
                defaultTermDays: firmForm.defaultTermDays.trim(),
              }
            : f
        )
      );
    } else {
      const created: FirmDirectoryEntry = {
        id: `FRM-${Date.now()}`,
        no: firmDirectory.length + 1,
        name: cleanName,
        phone: firmForm.phone.trim(),
        defaultTermDays: firmForm.defaultTermDays.trim(),
      };
      await onUpdateFirmDirectory([...firmDirectory, created]);
    }
    setFirmModalOpen(false);
  };

  const handleExportActiveTab = () => {
    if (activeVehicleSheet) {
      const rows = activeVehicleSheet.trips.map((t) => {
        const exp = calcTripExpense(t);
        return {
          SEFER: t.seq,
          'SEFER TARİHİ': t.date,
          'ÇEKİCİ PLAKA': t.tractorPlate,
          'DORSE PLAKA': t.trailerPlate,
          ŞOFÖR: t.driver,
          'NAKLİYE FİRMASI': t.firm,
          'FATURA TUTARI (₺)': t.invoiceAmount,
          'FATURA NO': t.invoiceNo,
          'PLANLANAN ÖDEME TARİHİ': t.plannedPayDate,
          'VADE UYARISI': computeDueBadge(t).label,
          'ÖDEME DURUMU': t.paymentStatus === 'ÖDENDİ' ? 'Ödendi' : 'Bekliyor',
          'HGS (₺)': t.hgs,
          'KOMİSYON (₺)': t.commission,
          'HARCIRAH (₺)': t.allowance,
          'YAKIT (₺)': t.fuel,
          'DİĞER MASRAF (₺)': t.otherExpense,
          'TOPLAM GİDER (₺)': exp,
          'NET SEFER TUTARI (₺)': t.invoiceAmount - exp,
          'HİZMET ROTASI': t.route,
          'İLETİŞİM NO': t.phone,
          'AÇIKLAMA / NOT': t.note,
        };
      });
      exportSheetToExcel(
        activeVehicleSheet.sheetTitle.slice(0, 28),
        `ASAV-${activeVehicleSheet.sheetTitle.replace(/\s+/g, '-')}-${selectedMonth}.xlsx`,
        rows
      );
      return;
    }

    if (activeTab === 'firms') {
      exportSheetToExcel(
        'Firmalar Rehberi',
        `ASAV-Firmalar-Rehberi-${selectedMonth}.xlsx`,
        aggregatedFirms.map((f) => ({
          NO: f.no,
          'FİRMA ADI': f.name,
          'İLETİŞİM NO': f.phone || '—',
          'TOPLAM SEFER': f.tripCount,
          'TOPLAM FATURA TUTARI (₺)': f.totalInvoice,
          'BEKLEYEN ALACAK (₺)': f.pending,
        }))
      );
      return;
    }

    exportSheetToExcel(
      'Yönetim Özeti',
      `ASAV-Yonetim-Ozeti-${selectedMonth}.xlsx`,
      monthSheets.map((s) => {
        const st = calcSheetStats(s);
        return {
          'ARAÇ SAYFASI': s.sheetTitle,
          'ÇEKİCİ PLAKA': s.tractorPlate,
          'DORSE PLAKA': s.trailerPlate,
          'VARSAYILAN ŞOFÖR': s.defaultDriver,
          'SEFER ADEDİ': st.tripCount,
          'TOPLAM FATURA (₺)': st.totalInvoice,
          'TAHSİL EDİLEN (₺)': st.collected,
          'BEKLEYEN ALACAK (₺)': st.pending,
          'GECİKEN ALACAK (₺)': st.overdue,
          'TOPLAM GİDER (₺)': st.totalExpense,
          'NET KAZANÇ (₺)': st.netProfit,
        };
      })
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Month Selector, Tabs, Export */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0B2147] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#A81B33]" />
              {lang === 'tr'
                ? 'Araçlar Aylık Bilgi · Operasyon & Finans Özeti'
                : 'Monthly Fleet Operations & Finance'}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === 'tr'
                ? 'Yönetim Özeti, araç bazlı 21 sütunlu sefer çizelgeleri, yakıt/km analizi ve Firmalar Rehberi'
                : 'Executive summary, per-vehicle 21-column trip sheets, fuel/km logs, and Firm Directory'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setActiveTab('summary');
              }}
              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0B2147] bg-white"
            >
              {months.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setNewSheetOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === 'tr' ? 'Araç / Ay Ekle' : 'Add Sheet'}
            </button>

            <button
              type="button"
              onClick={handleExportActiveTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
          </div>
        </div>

        {/* Excel-style Bottom/Top Sheet Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar border-t border-slate-100 pt-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'summary'
                ? 'bg-[#0B2147] text-white shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            {lang === 'tr' ? 'Yönetim Özeti' : 'Summary'}
          </button>

          {monthSheets.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveTab(s.id);
                setSearch('');
                setPayFilter('all');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                activeTab === s.id
                  ? 'bg-[#A81B33] text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{s.sheetTitle}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                  activeTab === s.id ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {s.trips.length}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setActiveTab('firms');
              setSearch('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'firms'
                ? 'bg-[#0B2147] text-white shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {lang === 'tr' ? 'Firmalar Rehberi' : 'Firm Directory'}
          </button>
        </div>
      </div>

      {/* TAB 1: YÖNETİM ÖZETİ */}
      {activeTab === 'summary' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <KpiCard
              title="FİLO TOPLAM SEFER"
              value={`${fleetTotals.tripCount}`}
              subtitle="Tüm araçların aylık sefer adedi"
              icon={Truck}
              accent="navy"
            />
            <KpiCard
              title="TOPLAM FATURA CİROSU"
              value={formatTry(fleetTotals.totalInvoice)}
              subtitle="Kesilen tüm faturaların toplamı"
              icon={BarChart3}
              accent="navy"
            />
            <KpiCard
              title="TAHSİL EDİLEN TUTAR"
              value={formatTry(fleetTotals.collected)}
              subtitle="Ödemesi hesaba geçen tutar"
              icon={CheckCircle2}
              accent="emerald"
            />
            <KpiCard
              title="BEKLEYEN TOPLAM ALACAK"
              value={formatTry(fleetTotals.pending)}
              subtitle="Henüz ödenmemiş açık faturalar"
              icon={Clock}
              accent="amber"
            />
            <KpiCard
              title="GECİKMİŞ / ACİL ALACAK"
              value={formatTry(fleetTotals.overdue)}
              subtitle="Vadesi geçmiş kritik tahsilatlar"
              icon={AlertTriangle}
              accent="crimson"
            />
            <KpiCard
              title="NET FİLO KAZANCI"
              value={formatTry(fleetTotals.netProfit)}
              subtitle="HGS, yakıt, harcırah, komisyon sonrası"
              icon={CheckCircle2}
              accent={fleetTotals.netProfit >= 0 ? 'emerald' : 'crimson'}
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <h3 className="text-xs sm:text-sm font-bold text-[#0B2147]">
                ARAÇ BAZLI PERFORMANS, GELİR-GİDER VE TAHSİLAT KARŞILAŞTIRMA TABLOSU
              </h3>
              <span className="text-[11px] text-slate-500">
                Detay için araç satırına tıklayın
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">ARAÇ SAYFASI</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">ÇEKİCİ PLAKA</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">DORSE PLAKA</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">VARSAYILAN ŞOFÖR</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">SEFER</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">TOPLAM FATURA</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">TAHSİL EDİLEN</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">BEKLEYEN ALACAK</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">GECİKEN ALACAK</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">TOPLAM GİDER</th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">NET KAZANÇ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthSheets.map((s) => {
                    const st = calcSheetStats(s);
                    return (
                      <tr
                        key={s.id}
                        onClick={() => setActiveTab(s.id)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 font-bold text-[#0B2147] whitespace-nowrap">
                          {s.sheetTitle}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {s.tractorPlate}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {s.trailerPlate || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700 whitespace-nowrap">
                          {s.defaultDriver || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                          {st.tripCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatTry(st.totalInvoice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatTry(st.collected)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                          {formatTry(st.pending)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-red-600 tabular-nums whitespace-nowrap">
                          {formatTry(st.overdue)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                          {formatTry(st.totalExpense)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                            st.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatTry(st.netProfit)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[#0B2147]/5 font-bold border-t-2 border-[#0B2147]/20">
                    <td className="py-3 px-3 text-[#0B2147]" colSpan={4}>
                      FİLO TOPLAMI ({monthSheets.length} Araç Sayfası)
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{fleetTotals.tripCount}</td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatTry(fleetTotals.totalInvoice)}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatTry(fleetTotals.collected)}
                    </td>
                    <td className="py-3 px-3 text-right text-amber-700 tabular-nums whitespace-nowrap">
                      {formatTry(fleetTotals.pending)}
                    </td>
                    <td className="py-3 px-3 text-right text-red-600 tabular-nums whitespace-nowrap">
                      {formatTry(fleetTotals.overdue)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatTry(fleetTotals.totalExpense)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${
                        fleetTotals.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatTry(fleetTotals.netProfit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PER-VEHICLE SHEET (21 COLUMNS + KM/YAKIT ANALİZİ) */}
      {activeVehicleSheet && (
        <div className="space-y-4">
          {(() => {
            const st = calcSheetStats(activeVehicleSheet);
            return (
              <>
                <div className="bg-[#0B2147] text-white rounded-xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold flex items-center gap-2">
                      <Truck className="w-4 h-4 text-emerald-400" />
                      {activeVehicleSheet.sheetTitle} · ARAÇ SEFER, TAHSİLAT VE YAKIT TAKİP SİSTEMİ
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      Varsayılan Çekici: <strong className="text-white">{activeVehicleSheet.tractorPlate}</strong> ·
                      Varsayılan Dorse: <strong className="text-white">{activeVehicleSheet.trailerPlate || '—'}</strong> ·
                      Varsayılan Şoför: <strong className="text-white">{activeVehicleSheet.defaultDriver || '—'}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={openAddTrip}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Yeni Sefer Ekle
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                  <KpiCard title="TOPLAM SEFER" value={`${st.tripCount}`} subtitle="Araç sefer adedi" icon={Truck} accent="navy" />
                  <KpiCard title="TOPLAM FATURA" value={formatTry(st.totalInvoice)} subtitle="Fatura toplamı" icon={BarChart3} accent="navy" />
                  <KpiCard title="TAHSİL EDİLEN" value={formatTry(st.collected)} subtitle="Ödenen faturalar" icon={CheckCircle2} accent="emerald" />
                  <KpiCard title="BEKLEYEN ALACAK" value={formatTry(st.pending)} subtitle="Açık faturalar" icon={Clock} accent="amber" />
                  <KpiCard
                    title="NET SEFER KAZANCI"
                    value={formatTry(st.netProfit)}
                    subtitle={`Toplam gider: ${formatTry(st.totalExpense)}`}
                    icon={CheckCircle2}
                    accent={st.netProfit >= 0 ? 'emerald' : 'crimson'}
                  />
                </div>

                {/* Filters & 21-Column Table */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(['all', 'ÖDENDİ', 'BEKLİYOR'] as const).map((stKey) => (
                        <button
                          key={stKey}
                          type="button"
                          onClick={() => setPayFilter(stKey)}
                          className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                            payFilter === stKey
                              ? 'bg-[#0B2147] text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {stKey === 'all' ? 'Tümü' : stKey}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Firma, şoför, rota, fatura no..."
                        className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2147]"
                      />
                    </div>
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
                          <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">İŞLEM</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTrips.map((t) => {
                          const exp = calcTripExpense(t);
                          const net = (t.invoiceAmount || 0) - exp;
                          const badge = computeDueBadge(t);
                          return (
                            <tr key={t.id} className="hover:bg-slate-50">
                              <td className="py-2 px-2.5 font-bold text-[#0B2147] tabular-nums">{t.seq}</td>
                              <td className="py-2 px-2.5 whitespace-nowrap">{t.date || '—'}</td>
                              <td className="py-2 px-2.5 font-semibold whitespace-nowrap">{t.tractorPlate}</td>
                              <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">{t.trailerPlate || '—'}</td>
                              <td className="py-2 px-2.5 whitespace-nowrap">{t.driver}</td>
                              <td className="py-2 px-2.5 font-bold text-slate-900 whitespace-nowrap">{t.firm}</td>
                              <td className="py-2 px-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                                {formatTry(t.invoiceAmount)}
                              </td>
                              <td className="py-2 px-2.5 font-mono text-[11px] whitespace-nowrap">{t.invoiceNo || '—'}</td>
                              <td className="py-2 px-2.5 whitespace-nowrap">{t.plannedPayDate || '—'}</td>
                              <td className="py-2 px-2.5 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleTripStatus(activeVehicleSheet.id, t.id)}
                                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                                    t.paymentStatus === 'ÖDENDİ'
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                  }`}
                                >
                                  {t.paymentStatus}
                                </button>
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                                {t.hgs ? formatTry(t.hgs) : '—'}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                                {t.commission ? formatTry(t.commission) : '—'}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                                {t.allowance ? formatTry(t.allowance) : '—'}
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold text-amber-800 tabular-nums whitespace-nowrap">
                                {t.fuel ? formatTry(t.fuel) : '—'}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap">
                                {t.otherExpense ? formatTry(t.otherExpense) : '—'}
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                {formatTry(exp)}
                              </td>
                              <td
                                className={`py-2 px-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                                  net >= 0 ? 'text-emerald-700' : 'text-red-600'
                                }`}
                              >
                                {formatTry(net)}
                              </td>
                              <td className="py-2 px-2.5 font-medium whitespace-nowrap">{t.route || '—'}</td>
                              <td className="py-2 px-2.5 whitespace-nowrap">{t.phone || '—'}</td>
                              <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">{t.note || '—'}</td>
                              <td className="py-2 px-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditTrip(t)}
                                    className="p-1 rounded hover:bg-slate-200 text-slate-600"
                                    title="Düzenle"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTrip(activeVehicleSheet.id, t.id)}
                                    className="p-1 rounded hover:bg-red-100 text-red-600"
                                    title="Sil"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {/* TOPLAM Footer */}
                        <tr className="bg-[#0B2147]/5 font-bold border-t-2 border-[#0B2147]/20">
                          <td className="py-2.5 px-2.5 text-[#0B2147]" colSpan={6}>
                            TOPLAM ({st.tripCount} Sefer)
                          </td>
                          <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatTry(st.totalInvoice)}
                          </td>
                          <td colSpan={4} />
                          <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatTry(st.hgs)}
                          </td>
                          <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatTry(st.commission)}
                          </td>
                          <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatTry(st.allowance)}
                          </td>
                          <td className="py-2.5 px-2.5 text-right text-amber-800 tabular-nums whitespace-nowrap">
                            {formatTry(st.fuel)}
                          </td>
                          <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatTry(st.otherExpense)}
                          </td>
                          <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatTry(st.totalExpense)}
                          </td>
                          <td
                            className={`py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap ${
                              st.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {formatTry(st.netProfit)}
                          </td>
                          <td colSpan={4} />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Bottom Section: ARAÇ KİLOMETRE VE YAKIT TÜKETİM ANALİZİ */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Fuel className="w-4 h-4 text-[#A81B33]" />
                      <h3 className="text-xs sm:text-sm font-bold text-[#0B2147]">
                        {activeVehicleSheet.tractorPlate} | ARAÇ KİLOMETRE VE YAKIT TÜKETİM ANALİZİ
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFuelForm({ ...emptyFuelForm, date: new Date().toLocaleDateString('tr-TR') });
                        setFuelModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2147] text-white text-xs font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      KM / Yakıt Kaydı Ekle
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                          <th className="py-2 px-3 font-bold">KAYIT</th>
                          <th className="py-2 px-3 font-bold">TARİH</th>
                          <th className="py-2 px-3 font-bold text-right">GİDİŞ KM</th>
                          <th className="py-2 px-3 font-bold text-right">VARIŞ KM</th>
                          <th className="py-2 px-3 font-bold text-right">TOPLAM KM</th>
                          <th className="py-2 px-3 font-bold text-right">GİDİŞ DEPO (L)</th>
                          <th className="py-2 px-3 font-bold text-right">VARIŞ DEPO (L)</th>
                          <th className="py-2 px-3 font-bold text-right">HARCANAN (L)</th>
                          <th className="py-2 px-3 font-bold text-right">YAKIT TUTARI</th>
                          <th className="py-2 px-3 font-bold text-right">L / 100 KM</th>
                          <th className="py-2 px-3 font-bold text-right">₺ / KM</th>
                          <th className="py-2 px-3 font-bold text-right">SİL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeVehicleSheet.fuelLogs.length === 0 ? (
                          <tr>
                            <td colSpan={12} className="py-5 text-center text-xs text-slate-400">
                              Henüz KM / depo litre kaydı girilmedi. Sefer yakıt tutarları yukarıdaki tabloda ve Yakıt (Petrol) sekmesinde takip edilmektedir.
                            </td>
                          </tr>
                        ) : (
                          activeVehicleSheet.fuelLogs.map((l, idx) => {
                            const km = Math.max(0, l.endKm - l.startKm);
                            const l100 = km > 0 ? (l.fuelUsedL / km) * 100 : 0;
                            const tryPerKm = km > 0 ? l.fuelAmountTry / km : 0;
                            return (
                              <tr key={l.id} className="hover:bg-slate-50">
                                <td className="py-2 px-3 font-bold">{idx + 1}</td>
                                <td className="py-2 px-3">{l.date}</td>
                                <td className="py-2 px-3 text-right tabular-nums">{l.startKm.toLocaleString('tr-TR')}</td>
                                <td className="py-2 px-3 text-right tabular-nums">{l.endKm.toLocaleString('tr-TR')}</td>
                                <td className="py-2 px-3 text-right font-bold tabular-nums">{km.toLocaleString('tr-TR')}</td>
                                <td className="py-2 px-3 text-right tabular-nums">{l.startTankL}</td>
                                <td className="py-2 px-3 text-right tabular-nums">{l.endTankL}</td>
                                <td className="py-2 px-3 text-right font-semibold tabular-nums">{l.fuelUsedL.toFixed(1)} L</td>
                                <td className="py-2 px-3 text-right font-bold tabular-nums">{formatTry(l.fuelAmountTry)}</td>
                                <td className="py-2 px-3 text-right tabular-nums">{l100.toFixed(2)} L</td>
                                <td className="py-2 px-3 text-right tabular-nums">{formatTry(tryPerKm)}</td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteFuelLog(activeVehicleSheet.id, l.id)}
                                    className="p-1 rounded hover:bg-red-100 text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* TAB 3: FİRMALAR REHBERİ */}
      {activeTab === 'firms' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B2147]">
                NAKLİYE FİRMALARI REHBERİ VE CARİ ÖZETİ ({aggregatedFirms.length} Firma)
              </h3>
              <p className="text-[11px] text-slate-500">
                Sefer adedi, toplam fatura ve bekleyen alacaklar tüm araç sayfalarından otomatik hesaplanır.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Firma veya telefon ara..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingFirmId(null);
                  setFirmForm({ name: '', phone: '', defaultTermDays: '' });
                  setFirmModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B2147] text-white text-xs font-bold shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Firma Ekle
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3 font-bold">NO</th>
                  <th className="py-2.5 px-3 font-bold">FİRMA ADI</th>
                  <th className="py-2.5 px-3 font-bold">İLETİŞİM NO</th>
                  <th className="py-2.5 px-3 font-bold text-right">TOPLAM SEFER</th>
                  <th className="py-2.5 px-3 font-bold text-right">TOPLAM FATURA TUTARI</th>
                  <th className="py-2.5 px-3 font-bold text-right">BEKLEYEN ALACAK</th>
                  <th className="py-2.5 px-3 font-bold text-right">DÜZENLE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aggregatedFirms.map((f) => (
                  <tr key={`${f.no}-${f.name}`} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-bold text-slate-500">{f.no}</td>
                    <td className="py-2 px-3 font-bold text-[#0B2147]">{f.name}</td>
                    <td className="py-2 px-3 text-slate-700">{f.phone || '—'}</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">{f.tripCount}</td>
                    <td className="py-2 px-3 text-right font-semibold tabular-nums">
                      {formatTry(f.totalInvoice)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-amber-700 tabular-nums">
                      {formatTry(f.pending)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {f.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFirmId(f.id!);
                            setFirmForm({
                              name: f.name,
                              phone: f.phone,
                              defaultTermDays: f.defaultTermDays,
                            });
                            setFirmModalOpen(true);
                          }}
                          className="p-1 rounded hover:bg-slate-200 text-slate-600"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Trip Add/Edit Modal */}
      <Modal
        open={tripModalOpen}
        onClose={() => setTripModalOpen(false)}
        title={editingTripId ? 'Sefer Kaydını Düzenle' : 'Yeni Aylık Sefer Ekle'}
      >
        <form onSubmit={handleSaveTrip} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Sefer No</label>
              <input
                type="number"
                value={tripForm.seq}
                onChange={(e) => setTripForm({ ...tripForm, seq: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tarih</label>
              <input
                type="text"
                value={tripForm.date}
                onChange={(e) => setTripForm({ ...tripForm, date: e.target.value })}
                placeholder="02.12.2026"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Ödeme Durumu</label>
              <select
                value={tripForm.paymentStatus}
                onChange={(e) =>
                  setTripForm({ ...tripForm, paymentStatus: e.target.value as 'ÖDENDİ' | 'BEKLİYOR' })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="BEKLİYOR">BEKLİYOR</option>
                <option value="ÖDENDİ">ÖDENDİ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nakliye Firması *</label>
              <input
                required
                type="text"
                value={tripForm.firm}
                onChange={(e) => setTripForm({ ...tripForm, firm: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Hizmet Rotası</label>
              <input
                type="text"
                value={tripForm.route}
                onChange={(e) => setTripForm({ ...tripForm, route: e.target.value })}
                placeholder="SAKARYA-ANKARA"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fatura Tutarı (₺)</label>
              <input
                type="number"
                step="0.01"
                value={tripForm.invoiceAmount}
                onChange={(e) => setTripForm({ ...tripForm, invoiceAmount: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fatura No</label>
              <input
                type="text"
                value={tripForm.invoiceNo}
                onChange={(e) => setTripForm({ ...tripForm, invoiceNo: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Planlanan Ödeme</label>
              <input
                type="text"
                value={tripForm.plannedPayDate}
                onChange={(e) => setTripForm({ ...tripForm, plannedPayDate: e.target.value })}
                placeholder="10.12.2026"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">HGS (₺)</label>
              <input
                type="number"
                step="0.01"
                value={tripForm.hgs}
                onChange={(e) => setTripForm({ ...tripForm, hgs: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Komisyon</label>
              <input
                type="number"
                step="0.01"
                value={tripForm.commission}
                onChange={(e) => setTripForm({ ...tripForm, commission: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Harcırah</label>
              <input
                type="number"
                step="0.01"
                value={tripForm.allowance}
                onChange={(e) => setTripForm({ ...tripForm, allowance: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Yakıt (₺)</label>
              <input
                type="number"
                step="0.01"
                value={tripForm.fuel}
                onChange={(e) => setTripForm({ ...tripForm, fuel: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Diğer</label>
              <input
                type="number"
                step="0.01"
                value={tripForm.otherExpense}
                onChange={(e) => setTripForm({ ...tripForm, otherExpense: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Şoför</label>
              <input
                type="text"
                value={tripForm.driver}
                onChange={(e) => setTripForm({ ...tripForm, driver: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Açıklama / Not</label>
              <input
                type="text"
                value={tripForm.note}
                onChange={(e) => setTripForm({ ...tripForm, note: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setTripModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0B2147] text-white font-bold"
            >
              Kaydet
            </button>
          </div>
        </form>
      </Modal>

      {/* Fuel KM Modal */}
      <Modal
        open={fuelModalOpen}
        onClose={() => setFuelModalOpen(false)}
        title="KM & Yakıt Tüketim Kaydı Ekle"
      >
        <form onSubmit={handleSaveFuelLog} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tarih</label>
              <input
                required
                type="text"
                value={fuelForm.date}
                onChange={(e) => setFuelForm({ ...fuelForm, date: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Yakıt Tutarı (₺)</label>
              <input
                type="number"
                step="0.01"
                value={fuelForm.fuelAmountTry}
                onChange={(e) => setFuelForm({ ...fuelForm, fuelAmountTry: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Gidiş KM</label>
              <input
                type="number"
                value={fuelForm.startKm}
                onChange={(e) => setFuelForm({ ...fuelForm, startKm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Varış KM</label>
              <input
                type="number"
                value={fuelForm.endKm}
                onChange={(e) => setFuelForm({ ...fuelForm, endKm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Gidiş Depo (L)</label>
              <input
                type="number"
                step="0.1"
                value={fuelForm.startTankL}
                onChange={(e) => setFuelForm({ ...fuelForm, startTankL: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Varış Depo (L)</label>
              <input
                type="number"
                step="0.1"
                value={fuelForm.endTankL}
                onChange={(e) => setFuelForm({ ...fuelForm, endTankL: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Harcanan (L)</label>
              <input
                type="number"
                step="0.1"
                value={fuelForm.fuelUsedL}
                onChange={(e) => setFuelForm({ ...fuelForm, fuelUsedL: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFuelModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0B2147] text-white font-bold"
            >
              Kaydet
            </button>
          </div>
        </form>
      </Modal>

      {/* New Sheet Modal */}
      <Modal
        open={newSheetOpen}
        onClose={() => setNewSheetOpen(false)}
        title="Yeni Araç / Ay Sayfası Ekle"
      >
        <form onSubmit={handleCreateSheet} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Ay Kodu (YYYY-MM)</label>
              <input
                required
                type="text"
                value={newSheetForm.monthKey}
                onChange={(e) => setNewSheetForm({ ...newSheetForm, monthKey: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Dönem Adı</label>
              <input
                required
                type="text"
                value={newSheetForm.monthLabel}
                onChange={(e) => setNewSheetForm({ ...newSheetForm, monthLabel: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Çekici Plaka *</label>
              <input
                required
                type="text"
                value={newSheetForm.tractorPlate}
                onChange={(e) => setNewSheetForm({ ...newSheetForm, tractorPlate: e.target.value })}
                placeholder="54 ABC 123"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Sayfa Başlığı</label>
              <input
                type="text"
                value={newSheetForm.sheetTitle}
                onChange={(e) => setNewSheetForm({ ...newSheetForm, sheetTitle: e.target.value })}
                placeholder="Örn: 54 ABC 123"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Varsayılan Dorse</label>
              <input
                type="text"
                value={newSheetForm.trailerPlate}
                onChange={(e) => setNewSheetForm({ ...newSheetForm, trailerPlate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Varsayılan Şoför</label>
              <input
                type="text"
                value={newSheetForm.defaultDriver}
                onChange={(e) => setNewSheetForm({ ...newSheetForm, defaultDriver: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setNewSheetOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
            >
              İptal
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2147] text-white font-bold">
              Oluştur
            </button>
          </div>
        </form>
      </Modal>

      {/* Firm Add/Edit Modal */}
      <Modal
        open={firmModalOpen}
        onClose={() => setFirmModalOpen(false)}
        title={editingFirmId ? 'Firma Bilgisi Düzenle' : 'Yeni Firma Ekle'}
      >
        <form onSubmit={handleSaveFirm} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Firma Adı *</label>
            <input
              required
              type="text"
              value={firmForm.name}
              onChange={(e) => setFirmForm({ ...firmForm, name: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">İletişim No</label>
            <input
              type="text"
              value={firmForm.phone}
              onChange={(e) => setFirmForm({ ...firmForm, phone: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFirmModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
            >
              İptal
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2147] text-white font-bold">
              Kaydet
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
