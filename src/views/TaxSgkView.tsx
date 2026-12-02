import React, { useState } from 'react';
import { Landmark, CheckCircle2, Clock, RefreshCw, Plus, Pencil, Trash2, FileSpreadsheet, Upload } from 'lucide-react';
import { TaxCategory, TaxSgkItem, TaxStatus } from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ExcelImportModal } from '../components/common/ExcelImportModal';
import { exportSheetToExcel, trTaxCategory, trTaxStatus } from '../utils/excel';

interface TaxSgkViewProps {
  items: TaxSgkItem[];
  onCycleStatus: (id: string) => void;
  onCreateTaxSgk: (payload: Omit<TaxSgkItem, 'id'>) => void;
  onUpdateTaxSgk: (id: string, patch: Partial<TaxSgkItem>) => void;
  onDeleteTaxSgk: (id: string) => void;
  onImportTaxSgk: (items: TaxSgkItem[], mode: 'append' | 'replace') => Promise<void>;
}

const emptyTax: Omit<TaxSgkItem, 'id'> = {
  code: '',
  titleTr: '',
  titleEn: '',
  category: 'kdv',
  period: '',
  dueDate: '',
  daysRemaining: 0,
  amountTry: 0,
  status: 'preparing',
};

export const TaxSgkView: React.FC<TaxSgkViewProps> = ({
  items,
  onCycleStatus,
  onCreateTaxSgk,
  onUpdateTaxSgk,
  onDeleteTaxSgk,
  onImportTaxSgk,
}) => {
  const { lang, t } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<TaxSgkItem, 'id'>>(emptyTax);

  const openTotal = items
    .filter((i) => i.status !== 'paid')
    .reduce((a, b) => a + b.amountTry, 0);
  const paidTotal = items
    .filter((i) => i.status === 'paid')
    .reduce((a, b) => a + b.amountTry, 0);
  const urgentCount = items.filter((i) => i.status !== 'paid' && i.daysRemaining <= 7).length;

  const openNew = () => {
    setEditingId(null);
    setForm(emptyTax);
    setModalOpen(true);
  };

  const openEdit = (item: TaxSgkItem) => {
    setEditingId(item.id);
    setForm({
      code: item.code,
      titleTr: item.titleTr,
      titleEn: item.titleEn,
      category: item.category,
      period: item.period,
      dueDate: item.dueDate,
      daysRemaining: item.daysRemaining,
      amountTry: item.amountTry,
      status: item.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      titleEn: form.titleEn || form.titleTr,
    };
    if (editingId) onUpdateTaxSgk(editingId, payload);
    else onCreateTaxSgk(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title={lang === 'tr' ? 'Ödenecek SGK & Vergi' : 'Pending SGK & Tax'}
          value={formatTry(openTotal)}
          subtitle={lang === 'tr' ? 'Açık beyanname ve primler' : 'Open declarations & premiums'}
          icon={Landmark}
          accent="crimson"
        />
        <KpiCard
          title={lang === 'tr' ? 'Ödenen Dönem Yükümlülüğü' : 'Settled Obligations'}
          value={formatTry(paidTotal)}
          subtitle={lang === 'tr' ? 'Tahakkuku kapananlar' : 'Cleared tax & SGK items'}
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title={lang === 'tr' ? '7 Gün İçindeki Vade' : 'Due Within 7 Days'}
          value={`${urgentCount}`}
          subtitle={lang === 'tr' ? 'Acil ödeme talimatı' : 'Immediate wire release'}
          icon={Clock}
          accent="amber"
        />
        <KpiCard
          title={lang === 'tr' ? 'Toplam Beyanname Kalemi' : 'Total Filings'}
          value={`${items.length}`}
          subtitle={lang === 'tr' ? 'SGK 4A, MUHSGK, KDV-1, MTV' : 'SGK 4A, MUHSGK, VAT, MTV'}
          icon={Landmark}
          accent="navy"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'tr'
                ? 'SSK / SGK Prim ve Vergi Dairesi Takip Çizelgesi'
                : 'SGK Premiums & Tax Office Compliance Ledger'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'tr'
                ? 'Mali müşavir onayından banka ödemesine kadar adım adım durum takibi'
                : 'Track filing status from accountant preparation to treasury settlement'}
            </p>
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
                  'SSK ve Maliye',
                  `ASAV-SSK-Maliye-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  items.map((x) => ({
                    Kod: x.code,
                    Açıklama: x.titleTr,
                    Kategori: trTaxCategory(x.category),
                    Dönem: x.period,
                    Vade: x.dueDate,
                    'Tutar (₺)': x.amountTry,
                    Durum: trTaxStatus(x.status),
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

        {/* Mobile Tax & SGK Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {lang === 'tr' ? 'Henüz kayıtlı beyanname / prim bulunmuyor.' : 'No tax or SGK filings recorded yet.'}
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
            items.map((item) => (
              <div key={item.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0B2147]">{item.code}</span>
                  <StatusBadge status={item.status} />
                </div>
                <div className="text-xs font-semibold text-slate-900">
                  {lang === 'tr' ? item.titleTr : item.titleEn}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {item.period} · {item.dueDate}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatTry(item.amountTry)}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {item.status !== 'paid' && (
                    <button
                      onClick={() => onCycleStatus(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2147] text-white text-[11px] font-semibold"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {t.actions.advanceStatus}
                    </button>
                  )}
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
                <th className="py-3 px-4">{t.tables.taxCode}</th>
                <th className="py-3 px-4">{t.tables.period}</th>
                <th className="py-3 px-4">{t.tables.dueDate}</th>
                <th className="py-3 px-4">{t.tables.amount}</th>
                <th className="py-3 px-4">{t.tables.status}</th>
                <th className="py-3 px-4">{t.tables.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-400">
                    {lang === 'tr' ? 'Henüz kayıtlı beyanname / prim bulunmuyor.' : 'No tax or SGK filings recorded yet.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-[#0B2147]">{item.code}</div>
                      <div className="text-slate-700 font-medium mt-0.5">
                        {lang === 'tr' ? item.titleTr : item.titleEn}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">{item.period}</td>
                    <td className="py-3.5 px-4 tabular-nums">
                      <div>{item.dueDate}</div>
                      {item.status !== 'paid' && (
                        <div
                          className={`text-[11px] font-semibold ${
                            item.daysRemaining <= 5 ? 'text-[#C41E3A]' : 'text-slate-500'
                          }`}
                        >
                          {item.daysRemaining} {lang === 'tr' ? 'gün kaldı' : 'days left'}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900 tabular-nums">
                      {formatTry(item.amountTry)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        {item.status !== 'paid' && (
                          <button
                            onClick={() => onCycleStatus(item.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white text-[11px] font-semibold transition-colors"
                          >
                            <RefreshCw className="w-3 h-3" />
                            {t.actions.advanceStatus}
                          </button>
                        )}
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `${t.edit}: ${form.code}` : t.addNew}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kod</label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.category}</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as TaxCategory })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="sgk">SGK</option>
                <option value="muhtasar">Muhtasar</option>
                <option value="kdv">KDV</option>
                <option value="mtv">MTV</option>
                <option value="gecici">Geçici Vergi</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Açıklama</label>
            <input
              type="text"
              required
              value={form.titleTr}
              onChange={(e) => setForm({ ...form, titleTr: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.period}</label>
              <input
                type="text"
                required
                value={form.period}
                onChange={(e) => setForm({ ...form, period: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.dueDate}</label>
              <input
                type="text"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.amount} (₺)</label>
              <input
                type="number"
                min={0}
                value={form.amountTry}
                onChange={(e) => setForm({ ...form, amountTry: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.status}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaxStatus })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="preparing">{t.status.preparing}</option>
                <option value="approved">{t.status.approved}</option>
                <option value="paid">{t.status.paid}</option>
                <option value="overdue">{t.status.overdue}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteTaxSgk(editingId);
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
        entity="taxSgk"
        title={`${t.importExcel} · ${t.nav.taxSgk}`}
        onImport={(list, mode) => onImportTaxSgk(list as TaxSgkItem[], mode)}
      />
    </div>
  );
};
