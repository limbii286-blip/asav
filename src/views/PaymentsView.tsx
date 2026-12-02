import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Fuel,
  Wallet,
  Plus,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  MonthlyPerfPoint,
  PaymentCategory,
  PaymentDirection,
  PaymentItem,
  PaymentStatus,
} from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ExcelImportModal } from '../components/common/ExcelImportModal';
import {
  exportSheetToExcel,
  trPaymentCategory,
  trPaymentDirection,
  trPaymentStatus,
} from '../utils/excel';

interface PaymentsViewProps {
  payments: PaymentItem[];
  monthlyPerf: MonthlyPerfPoint[];
  onMarkPaid: (id: string) => void;
  onCreatePayment: (payload: Omit<PaymentItem, 'id'>) => void;
  onUpdatePayment: (id: string, patch: Partial<PaymentItem>) => void;
  onDeletePayment: (id: string) => void;
  onImportPayments: (items: PaymentItem[], mode: 'append' | 'replace') => Promise<void>;
}

const emptyPayment: Omit<PaymentItem, 'id'> = {
  invoiceNo: '',
  counterparty: '',
  category: 'freight_income',
  direction: 'receivable',
  dueDate: '',
  amountTry: 0,
  status: 'pending',
};

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  payments,
  monthlyPerf,
  onMarkPaid,
  onCreatePayment,
  onUpdatePayment,
  onDeletePayment,
  onImportPayments,
}) => {
  const { lang, t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [dirFilter, setDirFilter] = useState<'all' | 'receivable' | 'payable'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PaymentItem, 'id'>>(emptyPayment);

  const totals = useMemo(() => {
    const receivables = payments
      .filter((p) => p.direction === 'receivable' && p.status !== 'paid')
      .reduce((a, b) => a + b.amountTry, 0);
    const payables = payments
      .filter((p) => p.direction === 'payable' && p.status !== 'paid')
      .reduce((a, b) => a + b.amountTry, 0);
    const fuelTotal = payments
      .filter((p) => p.category === 'fuel')
      .reduce((a, b) => a + b.amountTry, 0);
    const paidReceivables = payments
      .filter((p) => p.direction === 'receivable' && p.status === 'paid')
      .reduce((a, b) => a + b.amountTry, 0);
    return { receivables, payables, fuelTotal, paidReceivables };
  }, [payments]);

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (dirFilter !== 'all' && p.direction !== dirFilter) return false;
      return true;
    });
  }, [payments, statusFilter, dirFilter]);

  const chartData = useMemo(() => {
    if (monthlyPerf.length > 0) {
      return monthlyPerf.map((m) => ({
        name: lang === 'tr' ? m.monthTr : m.monthEn,
        income: m.revenueTryK,
        expense: m.fuelCostTryK + m.maintenanceCostTryK,
      }));
    }
    if (payments.length > 0) {
      const monthLabel = new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', {
        month: 'short',
      });
      const incomeTry = payments
        .filter((p) => p.direction === 'receivable')
        .reduce((a, b) => a + b.amountTry, 0);
      const expenseTry = payments
        .filter((p) => p.direction === 'payable')
        .reduce((a, b) => a + b.amountTry, 0);
      return [
        {
          name: monthLabel,
          income: Math.round(incomeTry / 1000),
          expense: Math.round(expenseTry / 1000),
        },
      ];
    }
    return [];
  }, [monthlyPerf, payments, lang]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyPayment);
    setModalOpen(true);
  };

  const openEdit = (item: PaymentItem) => {
    setEditingId(item.id);
    setForm({
      invoiceNo: item.invoiceNo,
      counterparty: item.counterparty,
      category: item.category,
      direction: item.direction,
      dueDate: item.dueDate,
      amountTry: item.amountTry,
      status: item.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) onUpdatePayment(editingId, form);
    else onCreatePayment(form);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title={lang === 'tr' ? 'Bekleyen Navlun Alacağı' : 'Pending Receivables'}
          value={formatTry(totals.receivables)}
          subtitle={lang === 'tr' ? 'Açık müşteri navlun faturaları' : 'Open freight invoices'}
          icon={ArrowDownLeft}
          accent="emerald"
        />
        <KpiCard
          title={lang === 'tr' ? 'Ödenecek Tedarik & Yakıt' : 'Pending Payables'}
          value={formatTry(totals.payables)}
          subtitle={lang === 'tr' ? 'Akaryakıt, parça ve servis' : 'Fuel, parts & service'}
          icon={ArrowUpRight}
          accent="crimson"
        />
        <KpiCard
          title={lang === 'tr' ? 'Dönem Akaryakıt Gideri' : 'Period Fuel Spend'}
          value={formatTry(totals.fuelTotal)}
          subtitle={lang === 'tr' ? 'Toplam akaryakıt gideri' : 'Total fuel expenses'}
          icon={Fuel}
          accent="amber"
        />
        <KpiCard
          title={lang === 'tr' ? 'Tahsil Edilen Navlun' : 'Collected Freight'}
          value={formatTry(totals.paidReceivables)}
          subtitle={lang === 'tr' ? 'Banka hesabına geçen' : 'Settled in bank'}
          icon={Wallet}
          accent="navy"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-base font-bold text-slate-900 mb-3">
          {lang === 'tr'
            ? 'Aylık Gelir / Gider Karşılaştırması (₺ Bin)'
            : 'Monthly Cashflow Comparison (₺K)'}
        </h3>
        <div className="h-56 w-full">
          {chartData.length === 0 ? (
            <div className="h-full w-full rounded-xl border border-dashed border-slate-200 bg-slate-50/60 flex items-center justify-center p-6 text-center text-xs text-slate-500">
              {lang === 'tr'
                ? 'Henüz gelir/gider kaydı yok. Fatura ve ödeme ekledikçe grafik oluşacaktır.'
                : 'No financial records yet. Charts will populate as invoices are added.'}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Bar
                  dataKey="income"
                  name={lang === 'tr' ? 'Gelir (₺ Bin)' : 'Income (₺K)'}
                  fill="#0B2147"
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  dataKey="expense"
                  name={lang === 'tr' ? 'Operasyon Gideri (₺ Bin)' : 'Operating Expense (₺K)'}
                  fill="#C41E3A"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'receivable', 'payable'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDirFilter(d)}
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  dirFilter === d
                    ? 'bg-[#0B2147] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {d === 'all'
                  ? t.dashboard.allStatuses
                  : d === 'receivable'
                  ? lang === 'tr'
                    ? 'Alacaklar'
                    : 'Receivables'
                  : lang === 'tr'
                  ? 'Ödemeler'
                  : 'Payables'}
              </button>
            ))}
            {(['all', 'pending', 'overdue', 'paid'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  statusFilter === st
                    ? 'bg-[#A81B33] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st === 'all' ? t.dashboard.allStatuses : t.status[st]}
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
                  'Ödemeler',
                  `ASAV-Odemeler-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  filtered.map((p) => ({
                    'Fatura No': p.invoiceNo,
                    Cari: p.counterparty,
                    Kategori: trPaymentCategory(p.category),
                    Yön: trPaymentDirection(p.direction),
                    'Vade Tarihi': p.dueDate,
                    'Tutar (₺)': p.amountTry,
                    Durum: trPaymentStatus(p.status),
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

        {/* Mobile Payment Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {lang === 'tr' ? 'Henüz kayıtlı ödeme / fatura bulunmuyor.' : 'No payment records yet.'}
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
            filtered.map((item) => (
              <div key={item.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0B2147]">{item.invoiceNo}</span>
                  <StatusBadge status={item.status} />
                </div>
                <div className="text-xs font-bold text-slate-900">{item.counterparty}</div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {t.categories[item.category]} · {item.dueDate}
                  </span>
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      item.direction === 'receivable' ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {item.direction === 'receivable' ? '+' : '-'}
                    {formatTry(item.amountTry)}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {item.status !== 'paid' && (
                    <button
                      onClick={() => onMarkPaid(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2147] text-white text-[11px] font-semibold"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {t.actions.markPaid}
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
                <th className="py-3 px-4">{t.tables.invoiceNo}</th>
                <th className="py-3 px-4">{t.tables.counterparty}</th>
                <th className="py-3 px-4">{t.tables.category}</th>
                <th className="py-3 px-4">{t.tables.dueDate}</th>
                <th className="py-3 px-4">{t.tables.amount}</th>
                <th className="py-3 px-4">{t.tables.status}</th>
                <th className="py-3 px-4">{t.tables.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-400">
                    {lang === 'tr' ? 'Henüz kayıtlı ödeme / fatura bulunmuyor.' : 'No payment records yet.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#0B2147]">
                      {item.invoiceNo}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{item.counterparty}</td>
                    <td className="py-3.5 px-4 text-slate-600">{t.categories[item.category]}</td>
                    <td className="py-3.5 px-4 tabular-nums">{item.dueDate}</td>
                    <td
                      className={`py-3.5 px-4 font-bold tabular-nums ${
                        item.direction === 'receivable' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {item.direction === 'receivable' ? '+' : '-'}
                      {formatTry(item.amountTry)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        {item.status !== 'paid' && (
                          <button
                            onClick={() => onMarkPaid(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white text-[11px] font-semibold transition-colors"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {t.actions.markPaid}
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
        title={editingId ? `${t.edit}: ${form.invoiceNo}` : t.addNew}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.invoiceNo}</label>
              <input
                type="text"
                required
                placeholder="FT-2026-0001"
                value={form.invoiceNo}
                onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.dueDate}</label>
              <input
                type="text"
                required
                placeholder="GG.AA.YYYY"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">{t.tables.counterparty}</label>
            <input
              type="text"
              required
              value={form.counterparty}
              onChange={(e) => setForm({ ...form, counterparty: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.category}</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as PaymentCategory })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="freight_income">{t.categories.freight_income}</option>
                <option value="fuel">{t.categories.fuel}</option>
                <option value="parts_supply">{t.categories.parts_supply}</option>
                <option value="maintenance">{t.categories.maintenance}</option>
                <option value="toll_hgs">{t.categories.toll_hgs}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'tr' ? 'Yön' : 'Direction'}
              </label>
              <select
                value={form.direction}
                onChange={(e) =>
                  setForm({ ...form, direction: e.target.value as PaymentDirection })
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="receivable">{lang === 'tr' ? 'Alacak (+)' : 'Receivable (+)'}</option>
                <option value="payable">{lang === 'tr' ? 'Ödeme (-)' : 'Payable (-)'}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.amount} (₺)</label>
              <input
                type="number"
                min={0}
                required
                value={form.amountTry}
                onChange={(e) => setForm({ ...form, amountTry: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.status}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PaymentStatus })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="pending">{t.status.pending}</option>
                <option value="overdue">{t.status.overdue}</option>
                <option value="paid">{t.status.paid}</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  onDeletePayment(editingId);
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
        entity="payments"
        title={`${t.importExcel} · ${t.nav.payments}`}
        onImport={(items, mode) => onImportPayments(items as PaymentItem[], mode)}
      />
    </div>
  );
};
