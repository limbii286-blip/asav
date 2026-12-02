import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CalendarCheck2,
  FileCheck,
  Plus,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { ComplianceItem, ComplianceType } from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { Modal } from '../components/common/Modal';
import { ExcelImportModal } from '../components/common/ExcelImportModal';
import { exportSheetToExcel, trComplianceType } from '../utils/excel';

interface InsuranceViewProps {
  items: ComplianceItem[];
  warningDaysThreshold: number;
  onToggleRenewal: (id: string) => void;
  onCreateCompliance: (payload: Omit<ComplianceItem, 'id'>) => void;
  onUpdateCompliance: (id: string, patch: Partial<ComplianceItem>) => void;
  onDeleteCompliance: (id: string) => void;
  onImportCompliance: (items: ComplianceItem[], mode: 'append' | 'replace') => Promise<void>;
}

const emptyCompliance: Omit<ComplianceItem, 'id'> = {
  plate: '',
  vehicleModel: '',
  type: 'tuvturk',
  provider: '',
  policyNo: '',
  expiryDate: '',
  daysRemaining: 0,
  annualCostTry: 0,
  renewalScheduled: false,
};

export const InsuranceView: React.FC<InsuranceViewProps> = ({
  items,
  warningDaysThreshold,
  onToggleRenewal,
  onCreateCompliance,
  onUpdateCompliance,
  onDeleteCompliance,
  onImportCompliance,
}) => {
  const { lang, t } = useLanguage();
  const [typeFilter, setTypeFilter] = useState<'all' | ComplianceType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<ComplianceItem, 'id'>>(emptyCompliance);

  const sorted = useMemo(() => {
    return [...items]
      .filter((i) => typeFilter === 'all' || i.type === typeFilter)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [items, typeFilter]);

  const urgentCount = items.filter((i) => i.daysRemaining <= warningDaysThreshold).length;
  const scheduledCount = items.filter((i) => i.renewalScheduled).length;
  const totalCost = items.reduce((a, b) => a + b.annualCostTry, 0);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyCompliance);
    setModalOpen(true);
  };

  const openEdit = (item: ComplianceItem) => {
    setEditingId(item.id);
    setForm({
      plate: item.plate,
      vehicleModel: item.vehicleModel,
      type: item.type,
      provider: item.provider,
      policyNo: item.policyNo,
      expiryDate: item.expiryDate,
      daysRemaining: item.daysRemaining,
      annualCostTry: item.annualCostTry,
      renewalScheduled: item.renewalScheduled,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) onUpdateCompliance(editingId, form);
    else onCreateCompliance(form);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title={lang === 'tr' ? 'Yaklaşan Muayene / Poliçe' : 'Expiring Soon'}
          value={`${urgentCount}`}
          subtitle={
            lang === 'tr'
              ? `${warningDaysThreshold} gün içinde işlem gerekli`
              : `Due within ${warningDaysThreshold} days`
          }
          icon={AlertTriangle}
          accent="crimson"
        />
        <KpiCard
          title={lang === 'tr' ? 'Randevu / Yenileme Planlı' : 'Renewal Scheduled'}
          value={`${scheduledCount}`}
          subtitle={lang === 'tr' ? 'Takvime alınan evraklar' : 'Confirmed appointments'}
          icon={CalendarCheck2}
          accent="emerald"
        />
        <KpiCard
          title={lang === 'tr' ? 'Kayıtlı Evrak & Poliçe' : 'Tracked Policies'}
          value={`${items.length}`}
          subtitle={lang === 'tr' ? 'TÜVTÜRK, Kasko, Trafik, CMR' : 'TÜVTÜRK, Kasko, Traffic, CMR'}
          icon={ShieldCheck}
          accent="navy"
        />
        <KpiCard
          title={lang === 'tr' ? 'Yıllık Poliçe / Muayene Yükü' : 'Annual Compliance Cost'}
          value={formatTry(totalCost)}
          subtitle={lang === 'tr' ? 'Filo toplam yıllık tutar' : 'Total fleet annual cost'}
          icon={FileCheck}
          accent="amber"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'tuvturk', 'kasko', 'trafik', 'cmr', 'egzoz'] as const).map((tp) => (
              <button
                key={tp}
                onClick={() => setTypeFilter(tp)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  typeFilter === tp
                    ? 'bg-[#0B2147] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tp === 'all' ? t.dashboard.allStatuses : t.categories[tp]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2147] text-xs font-bold shadow-sm transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.importExcel}
            </button>
            <button
              onClick={() =>
                exportSheetToExcel(
                  'Sigorta ve Muayene',
                  `ASAV-Sigorta-Muayene-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  sorted.map((c) => ({
                    Plaka: c.plate,
                    'Araç Modeli': c.vehicleModel,
                    'Belge Türü': trComplianceType(c.type),
                    Kurum: c.provider,
                    'Poliçe No': c.policyNo,
                    'Bitiş Tarihi': c.expiryDate,
                    'Kalan Gün': c.daysRemaining,
                    'Tutar (₺)': c.annualCostTry,
                    'Yenileme Planlı': c.renewalScheduled ? 'Evet' : 'Hayır',
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {t.exportExcel}
            </button>
            <button
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.addNew}
            </button>
          </div>
        </div>

        {/* Mobile Compliance Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {sorted.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {lang === 'tr' ? 'Henüz kayıtlı evrak / poliçe bulunmuyor.' : 'No compliance records yet.'}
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
            sorted.map((item) => (
              <div key={item.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-[#0B2147]">{item.plate}</div>
                    <div className="text-[11px] text-slate-500">{t.categories[item.type]}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      item.daysRemaining <= 10
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {item.daysRemaining} {lang === 'tr' ? 'gün' : 'days'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    {item.provider} · {item.expiryDate}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatTry(item.annualCostTry)}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => onToggleRenewal(item.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold ${
                      item.renewalScheduled
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#0B2147] text-white'
                    }`}
                  >
                    {item.renewalScheduled ? t.actions.renewalPlanned : t.actions.scheduleRenewal}
                  </button>
                  <button
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-semibold"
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
                <th className="py-3 px-4">{t.tables.docType}</th>
                <th className="py-3 px-4">{t.tables.provider}</th>
                <th className="py-3 px-4">{t.tables.expiryDate}</th>
                <th className="py-3 px-4">{t.tables.daysLeft}</th>
                <th className="py-3 px-4">{t.tables.amount}</th>
                <th className="py-3 px-4">{t.tables.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-400">
                    {lang === 'tr' ? 'Henüz kayıtlı evrak / poliçe bulunmuyor.' : 'No compliance records yet.'}
                  </td>
                </tr>
              ) : (
                sorted.map((item) => {
                  const isCritical = item.daysRemaining <= 10;
                  const isWarn = item.daysRemaining <= warningDaysThreshold;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#0B2147]">{item.plate}</div>
                        <div className="text-[11px] text-slate-500">{item.vehicleModel}</div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {t.categories[item.type]}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800">{item.provider}</div>
                        <div className="text-[11px] font-mono text-slate-400">{item.policyNo}</div>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">{item.expiryDate}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                            isCritical
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : isWarn
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {item.daysRemaining} {lang === 'tr' ? 'gün' : 'days'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 tabular-nums">
                        {formatTry(item.annualCostTry)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onToggleRenewal(item.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                              item.renewalScheduled
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-[#0B2147] hover:bg-[#13346B] text-white'
                            }`}
                          >
                            {item.renewalScheduled
                              ? t.actions.renewalPlanned
                              : t.actions.scheduleRenewal}
                          </button>
                          <button
                            onClick={() => openEdit(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                          >
                            <Pencil className="w-3 h-3" />
                            {t.edit}
                          </button>
                        </div>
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
        title={editingId ? `${t.edit}: ${form.plate}` : t.addNew}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Plaka</label>
              <input
                type="text"
                required
                value={form.plate}
                onChange={(e) => setForm({ ...form, plate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.model}</label>
              <input
                type="text"
                required
                value={form.vehicleModel}
                onChange={(e) => setForm({ ...form, vehicleModel: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.docType}</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as ComplianceType })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="tuvturk">{t.categories.tuvturk}</option>
                <option value="kasko">{t.categories.kasko}</option>
                <option value="trafik">{t.categories.trafik}</option>
                <option value="cmr">{t.categories.cmr}</option>
                <option value="egzoz">{t.categories.egzoz}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.provider}</label>
              <input
                type="text"
                required
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Poliçe / Belge No</label>
              <input
                type="text"
                required
                value={form.policyNo}
                onChange={(e) => setForm({ ...form, policyNo: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.expiryDate}</label>
              <input
                type="text"
                required
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.daysLeft}</label>
              <input
                type="number"
                value={form.daysRemaining}
                onChange={(e) => setForm({ ...form, daysRemaining: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.amount} (₺)</label>
              <input
                type="number"
                min={0}
                value={form.annualCostTry}
                onChange={(e) => setForm({ ...form, annualCostTry: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteCompliance(editingId);
                  setModalOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.delete}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
        entity="compliance"
        title={`${t.importExcel} · ${t.nav.insurance}`}
        onImport={(list, mode) => onImportCompliance(list as ComplianceItem[], mode)}
      />
    </div>
  );
};
