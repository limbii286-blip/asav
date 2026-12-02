import React, { useMemo, useState } from 'react';
import { Fuel, Plus, Trash2, FileSpreadsheet, Truck, Gauge, Search } from 'lucide-react';
import { FuelKmLog, MonthlyVehicleSheet } from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { Modal } from '../components/common/Modal';
import { exportSheetToExcel } from '../utils/excel';

interface FuelTrackingViewProps {
  sheets: MonthlyVehicleSheet[];
  onAddFuelLog: (sheetId: string, log: Omit<FuelKmLog, 'id'>) => Promise<void>;
  onDeleteFuelLog: (sheetId: string, logId: string) => Promise<void>;
}

export const FuelTrackingView: React.FC<FuelTrackingViewProps> = ({
  sheets,
  onAddFuelLog,
  onDeleteFuelLog,
}) => {
  const { lang } = useLanguage();
  const [selectedPlate, setSelectedPlate] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [targetSheetId, setTargetSheetId] = useState<string>(() => sheets[0]?.id || '');
  const [form, setForm] = useState<Omit<FuelKmLog, 'id'>>({
    date: new Date().toLocaleDateString('tr-TR'),
    startKm: 0,
    endKm: 0,
    startTankL: 0,
    endTankL: 0,
    fuelUsedL: 0,
    fuelAmountTry: 0,
    station: '',
    note: '',
  });

  const vehicleSummaries = useMemo(() => {
    return sheets.map((s) => {
      const tripFuelTry = s.trips.reduce((acc, t) => acc + (t.fuel || 0), 0);
      const tripFuelCount = s.trips.filter((t) => (t.fuel || 0) > 0).length;
      const logFuelTry = s.fuelLogs.reduce((acc, l) => acc + (l.fuelAmountTry || 0), 0);
      const logLiters = s.fuelLogs.reduce((acc, l) => acc + (l.fuelUsedL || 0), 0);
      const logKm = s.fuelLogs.reduce((acc, l) => acc + Math.max(0, l.endKm - l.startKm), 0);
      return {
        sheet: s,
        tripFuelTry,
        tripFuelCount,
        logFuelTry,
        logLiters,
        logKm,
      };
    });
  }, [sheets]);

  const tripFuelEntries = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    const list: Array<{
      id: string;
      monthLabel: string;
      date: string;
      plate: string;
      driver: string;
      firm: string;
      route: string;
      fuelTry: number;
      note: string;
    }> = [];

    sheets.forEach((s) => {
      if (selectedPlate !== 'all' && s.tractorPlate !== selectedPlate) return;
      s.trips.forEach((t) => {
        if (!t.fuel || t.fuel <= 0) return;
        if (
          q &&
          !t.tractorPlate.toLocaleLowerCase('tr-TR').includes(q) &&
          !t.driver.toLocaleLowerCase('tr-TR').includes(q) &&
          !t.firm.toLocaleLowerCase('tr-TR').includes(q) &&
          !t.route.toLocaleLowerCase('tr-TR').includes(q)
        ) {
          return;
        }
        list.push({
          id: t.id,
          monthLabel: s.monthLabel,
          date: t.date,
          plate: t.tractorPlate,
          driver: t.driver,
          firm: t.firm,
          route: t.route,
          fuelTry: t.fuel,
          note: t.note,
        });
      });
    });

    return list;
  }, [sheets, selectedPlate, search]);

  const allKmLogs = useMemo(() => {
    const list: Array<{ sheetId: string; plate: string; log: FuelKmLog }> = [];
    sheets.forEach((s) => {
      if (selectedPlate !== 'all' && s.tractorPlate !== selectedPlate) return;
      s.fuelLogs.forEach((log) => list.push({ sheetId: s.id, plate: s.tractorPlate, log }));
    });
    return list;
  }, [sheets, selectedPlate]);

  const totals = useMemo(() => {
    const totalTripFuel = tripFuelEntries.reduce((a, b) => a + b.fuelTry, 0);
    const totalLogLiters = allKmLogs.reduce((a, b) => a + b.log.fuelUsedL, 0);
    const totalLogKm = allKmLogs.reduce(
      (a, b) => a + Math.max(0, b.log.endKm - b.log.startKm),
      0
    );
    const avgL100 = totalLogKm > 0 ? (totalLogLiters / totalLogKm) * 100 : 0;
    return {
      totalTripFuel,
      fuelTripCount: tripFuelEntries.length,
      logCount: allKmLogs.length,
      totalLogLiters,
      avgL100,
    };
  }, [tripFuelEntries, allKmLogs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sid = targetSheetId || sheets[0]?.id;
    if (!sid) return;
    const used =
      form.fuelUsedL > 0 ? form.fuelUsedL : Math.max(0, form.startTankL - form.endTankL);
    await onAddFuelLog(sid, { ...form, fuelUsedL: used });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title={lang === 'tr' ? 'Toplam Sefer Yakıt Gideri' : 'Total Trip Fuel'}
          value={formatTry(totals.totalTripFuel)}
          subtitle={lang === 'tr' ? 'Aylık sefer çizelgelerinden' : 'From monthly trip sheets'}
          icon={Fuel}
          accent="crimson"
        />
        <KpiCard
          title={lang === 'tr' ? 'Yakıtlı Sefer Adedi' : 'Fueled Trips'}
          value={`${totals.fuelTripCount}`}
          subtitle={lang === 'tr' ? 'Yakıt harcaması girilen sefer' : 'Trips with fuel spend'}
          icon={Truck}
          accent="navy"
        />
        <KpiCard
          title={lang === 'tr' ? 'KM / Depo Kaydı' : 'KM / Tank Logs'}
          value={`${totals.logCount}`}
          subtitle={lang === 'tr' ? 'Litre ve km ölçüm kaydı' : 'Odometer & tank entries'}
          icon={Gauge}
          accent="amber"
        />
        <KpiCard
          title={lang === 'tr' ? 'Ort. Tüketim' : 'Avg Consumption'}
          value={totals.avgL100 > 0 ? `${totals.avgL100.toFixed(1)} L` : '—'}
          subtitle={lang === 'tr' ? '100 km başına litre' : 'Liters per 100 km'}
          icon={Fuel}
          accent="emerald"
        />
      </div>

      {/* Vehicle Fuel Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {vehicleSummaries.map((vs) => {
          const isSel = selectedPlate === vs.sheet.tractorPlate;
          return (
            <button
              key={vs.sheet.id}
              type="button"
              onClick={() =>
                setSelectedPlate(isSel ? 'all' : vs.sheet.tractorPlate)
              }
              className={`text-left p-3.5 rounded-xl border transition-all ${
                isSel
                  ? 'bg-[#0B2147] text-white border-[#0B2147] shadow-md'
                  : 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{vs.sheet.tractorPlate}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isSel ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {vs.tripFuelCount} yakıtlı sefer
                </span>
              </div>
              <div className="text-base font-extrabold mt-1.5 tabular-nums">
                {formatTry(vs.tripFuelTry)}
              </div>
              <div className={`text-[11px] mt-0.5 ${isSel ? 'text-slate-300' : 'text-slate-500'}`}>
                Şoför: {vs.sheet.defaultDriver || '—'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Trip Fuel Ledger */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#0B2147]">
              Yakıt (Petrol) Harcamaları · Sefer Bazlı Döküm
            </h3>
            <p className="text-[11px] text-slate-500">
              {selectedPlate === 'all'
                ? 'Tüm araçların yakıt giderleri'
                : `${selectedPlate} yakıt giderleri`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Plaka, firma, rota..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setTargetSheetId(sheets[0]?.id || '');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B2147] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              KM / Depo Kaydı Ekle
            </button>
            <button
              type="button"
              onClick={() =>
                exportSheetToExcel(
                  'Yakıt Harcamaları',
                  'ASAV-Yakit-Petrol-Takip.xlsx',
                  tripFuelEntries.map((e) => ({
                    DÖNEM: e.monthLabel,
                    TARİH: e.date,
                    PLAKA: e.plate,
                    ŞOFÖR: e.driver,
                    FİRMA: e.firm,
                    ROTA: e.route,
                    'YAKIT TUTARI (₺)': e.fuelTry,
                    NOT: e.note,
                  }))
                )
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel İndir (.xlsx)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3 font-bold">TARİH</th>
                <th className="py-2.5 px-3 font-bold">PLAKA</th>
                <th className="py-2.5 px-3 font-bold">ŞOFÖR</th>
                <th className="py-2.5 px-3 font-bold">FİRMA</th>
                <th className="py-2.5 px-3 font-bold">ROTA</th>
                <th className="py-2.5 px-3 font-bold text-right">YAKIT TUTARI</th>
                <th className="py-2.5 px-3 font-bold">NOT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tripFuelEntries.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 whitespace-nowrap">{e.date}</td>
                  <td className="py-2 px-3 font-bold text-[#0B2147] whitespace-nowrap">{e.plate}</td>
                  <td className="py-2 px-3 whitespace-nowrap">{e.driver}</td>
                  <td className="py-2 px-3 font-semibold whitespace-nowrap">{e.firm}</td>
                  <td className="py-2 px-3 whitespace-nowrap">{e.route}</td>
                  <td className="py-2 px-3 text-right font-bold text-[#A81B33] tabular-nums whitespace-nowrap">
                    {formatTry(e.fuelTry)}
                  </td>
                  <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{e.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* KM & Tank Analysis Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-xs sm:text-sm font-bold text-[#0B2147]">
            KM & Depo (Litre) Tüketim Kayıtları
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                <th className="py-2 px-3 font-bold">PLAKA</th>
                <th className="py-2 px-3 font-bold">TARİH</th>
                <th className="py-2 px-3 font-bold text-right">TOPLAM KM</th>
                <th className="py-2 px-3 font-bold text-right">HARCANAN (L)</th>
                <th className="py-2 px-3 font-bold text-right">TUTAR</th>
                <th className="py-2 px-3 font-bold text-right">L / 100 KM</th>
                <th className="py-2 px-3 font-bold text-right">SİL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allKmLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-5 text-center text-xs text-slate-400">
                    Henüz KM / depo litre kaydı bulunmuyor. Yukarıdan yeni ölçüm ekleyebilirsiniz.
                  </td>
                </tr>
              ) : (
                allKmLogs.map(({ sheetId, plate, log }) => {
                  const km = Math.max(0, log.endKm - log.startKm);
                  const l100 = km > 0 ? (log.fuelUsedL / km) * 100 : 0;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-[#0B2147]">{plate}</td>
                      <td className="py-2 px-3">{log.date}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{km.toLocaleString('tr-TR')}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{log.fuelUsedL.toFixed(1)} L</td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums">{formatTry(log.fuelAmountTry)}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{l100.toFixed(2)} L</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteFuelLog(sheetId, log.id)}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Yeni KM / Yakıt Tüketim Kaydı"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Araç Sayfası</label>
            <select
              value={targetSheetId}
              onChange={(e) => setTargetSheetId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.sheetTitle} ({s.monthLabel})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tarih</label>
              <input
                required
                type="text"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Yakıt Tutarı (₺)</label>
              <input
                type="number"
                step="0.01"
                value={form.fuelAmountTry}
                onChange={(e) => setForm({ ...form, fuelAmountTry: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Gidiş KM</label>
              <input
                type="number"
                value={form.startKm}
                onChange={(e) => setForm({ ...form, startKm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Varış KM</label>
              <input
                type="number"
                value={form.endKm}
                onChange={(e) => setForm({ ...form, endKm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Gidiş Depo (L)</label>
              <input
                type="number"
                step="0.1"
                value={form.startTankL}
                onChange={(e) => setForm({ ...form, startTankL: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Varış Depo (L)</label>
              <input
                type="number"
                step="0.1"
                value={form.endTankL}
                onChange={(e) => setForm({ ...form, endTankL: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Harcanan (L)</label>
              <input
                type="number"
                step="0.1"
                value={form.fuelUsedL}
                onChange={(e) => setForm({ ...form, fuelUsedL: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
