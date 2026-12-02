import React, { useEffect, useMemo, useState } from 'react';
import {
  Filter,
  Wrench,
  ClipboardList,
  Plus,
  Minus,
  Search,
  ArrowUpRight,
  Pencil,
  Trash2,
  RefreshCw,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  NavRoute,
  PartCategory,
  PartRequest,
  PartRequestStatus,
  Personnel,
  SparePart,
  Vehicle,
} from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ExcelImportModal } from '../components/common/ExcelImportModal';
import { exportSheetToExcel, trPartCategory } from '../utils/excel';

interface PartsViewProps {
  activeSubRoute: 'parts-filters' | 'parts-mechanical' | 'parts-requests';
  onNavigate: (route: NavRoute) => void;
  parts: SparePart[];
  requests: PartRequest[];
  vehicles: Vehicle[];
  personnel?: Personnel[];
  onAdjustStock: (id: string, delta: number) => void;
  onIssuePart: (sku: string, plate: string, qty: number, mechanic: string) => void;
  onCreatePart: (payload: Omit<SparePart, 'id'>) => void;
  onUpdatePart: (id: string, patch: Partial<SparePart>) => void;
  onDeletePart: (id: string) => void;
  onUpdatePartRequestStatus: (id: string, status: PartRequestStatus) => void;
  onDeletePartRequest: (id: string) => void;
  onImportParts: (items: SparePart[], mode: 'append' | 'replace') => Promise<void>;
}

const emptyPart: Omit<SparePart, 'id'> = {
  sku: '',
  nameTr: '',
  nameEn: '',
  category: 'filter',
  compatibleModels: '',
  stock: 0,
  minStock: 0,
  unitPriceTry: 0,
  binLocation: '',
  lastRestocked: '',
};

export const PartsView: React.FC<PartsViewProps> = ({
  activeSubRoute,
  onNavigate,
  parts,
  requests,
  vehicles,
  personnel = [],
  onAdjustStock,
  onIssuePart,
  onCreatePart,
  onUpdatePart,
  onDeletePart,
  onUpdatePartRequestStatus,
  onDeletePartRequest,
  onImportParts,
}) => {
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState('');
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedSku, setSelectedSku] = useState(parts[0]?.sku || '');
  const [selectedPlate, setSelectedPlate] = useState(vehicles[0]?.plate || '');
  const [issueQty, setIssueQty] = useState(1);
  const [mechanic, setMechanic] = useState('');

  useEffect(() => {
    if (!selectedSku && parts[0]?.sku) {
      setSelectedSku(parts[0].sku);
    }
  }, [parts, selectedSku]);

  const mechanicOptions = useMemo(
    () => personnel.filter((p) => p.role === 'mechanic'),
    [personnel]
  );

  const [partModalOpen, setPartModalOpen] = useState(false);
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [partForm, setPartForm] = useState<Omit<SparePart, 'id'>>(emptyPart);

  const visibleParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parts.filter((p) => {
      if (activeSubRoute === 'parts-filters' && p.category !== 'filter') return false;
      if (activeSubRoute === 'parts-mechanical' && p.category === 'filter') return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.nameTr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q)
      );
    });
  }, [parts, activeSubRoute, search]);

  const handleSubmitIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSku || issueQty < 1) return;
    onIssuePart(selectedSku, selectedPlate, issueQty, mechanic);
    setIssueModalOpen(false);
    setIssueQty(1);
  };

  const openNewPart = () => {
    setEditingPartId(null);
    setPartForm({
      ...emptyPart,
      category: activeSubRoute === 'parts-mechanical' ? 'brake' : 'filter',
    });
    setPartModalOpen(true);
  };

  const openEditPart = (p: SparePart) => {
    setEditingPartId(p.id);
    setPartForm({
      sku: p.sku,
      nameTr: p.nameTr,
      nameEn: p.nameEn,
      category: p.category,
      compatibleModels: p.compatibleModels,
      stock: p.stock,
      minStock: p.minStock,
      unitPriceTry: p.unitPriceTry,
      binLocation: p.binLocation,
      lastRestocked: p.lastRestocked,
    });
    setPartModalOpen(true);
  };

  const handleSavePart = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...partForm, nameEn: partForm.nameEn || partForm.nameTr };
    if (editingPartId) onUpdatePart(editingPartId, payload);
    else onCreatePart(payload);
    setPartModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-2 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <button
            onClick={() => onNavigate('parts-filters')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeSubRoute === 'parts-filters'
                ? 'bg-[#0B2147] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Filter className="w-4 h-4" />
            {t.nav.partsFilters}
          </button>
          <button
            onClick={() => onNavigate('parts-mechanical')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeSubRoute === 'parts-mechanical'
                ? 'bg-[#0B2147] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Wrench className="w-4 h-4" />
            {t.nav.partsMechanical}
          </button>
          <button
            onClick={() => onNavigate('parts-requests')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeSubRoute === 'parts-requests'
                ? 'bg-[#0B2147] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            {t.nav.partsRequests}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSubRoute !== 'parts-requests' && (
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2147] text-xs font-bold shadow-sm transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.importExcel}
            </button>
          )}
          <button
            onClick={() =>
              exportSheetToExcel(
                'DAF Yedek Parça',
                `ASAV-DAF-Parca-${new Date().toISOString().slice(0, 10)}.xlsx`,
                visibleParts.map((p) => ({
                  'DAF Parça Kodu': p.sku,
                  'Parça Adı': p.nameTr,
                  Kategori: trPartCategory(p.category),
                  'Uyumlu Seri': p.compatibleModels,
                  Raf: p.binLocation,
                  Stok: p.stock,
                  'Min Stok': p.minStock,
                  'Birim Fiyat (₺)': p.unitPriceTry,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {t.exportExcel}
          </button>
          {activeSubRoute !== 'parts-requests' && (
            <button
              onClick={openNewPart}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.addNew}
            </button>
          )}
          <button
            onClick={() => setIssueModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold shadow-sm transition-colors"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            {t.actions.issuePart}
          </button>
        </div>
      </div>

      {/* Parts Inventory Table */}
      {(activeSubRoute === 'parts-filters' || activeSubRoute === 'parts-mechanical') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {activeSubRoute === 'parts-filters'
                  ? t.nav.partsFilters
                  : t.nav.partsMechanical}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'tr'
                  ? 'DAF OEM stok seviyeleri, raf konumları ve hızlı stok düzeltme'
                  : 'DAF OEM inventory levels, bin locations, and quick stock adjustments'}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'tr' ? 'DAF kod veya parça adı...' : 'DAF SKU or part name...'}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2147]"
              />
            </div>
          </div>

          {/* Mobile Spare Parts Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {visibleParts.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  {lang === 'tr' ? 'Henüz kayıtlı yedek parça bulunmuyor.' : 'No spare parts recorded yet.'}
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
              visibleParts.map((part) => {
                const isLow = part.stock <= part.minStock;
                return (
                  <div key={part.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#0B2147]">{part.sku}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold tabular-nums text-[11px] ${
                          isLow
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {part.stock} / min {part.minStock}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      {lang === 'tr' ? part.nameTr : part.nameEn}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        Raf: <strong className="font-mono text-slate-700">{part.binLocation}</strong>
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatTry(part.unitPriceTry)}
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        onClick={() => onAdjustStock(part.id, -1)}
                        disabled={part.stock <= 0}
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onAdjustStock(part.id, 5)}
                        className="px-3 py-1.5 rounded-lg bg-[#0B2147] text-white text-xs font-semibold inline-flex items-center gap-0.5"
                      >
                        <Plus className="w-3.5 h-3.5" />5
                      </button>
                      <button
                        onClick={() => openEditPart(part)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {t.edit}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t.tables.sku}</th>
                  <th className="py-3 px-4">{t.tables.partName}</th>
                  <th className="py-3 px-4">{t.tables.compatible}</th>
                  <th className="py-3 px-4">{t.tables.binLocation}</th>
                  <th className="py-3 px-4">{t.tables.stockLevel}</th>
                  <th className="py-3 px-4">{t.tables.unitPrice}</th>
                  <th className="py-3 px-4">{t.tables.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {visibleParts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-400">
                      {lang === 'tr' ? 'Henüz kayıtlı yedek parça bulunmuyor.' : 'No spare parts recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  visibleParts.map((part) => {
                    const isLow = part.stock <= part.minStock;
                    return (
                      <tr key={part.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#0B2147]">{part.sku}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {lang === 'tr' ? part.nameTr : part.nameEn}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {t.categories[part.category]}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{part.compatibleModels}</td>
                        <td className="py-3.5 px-4 font-mono text-slate-700">{part.binLocation}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold tabular-nums text-[11px] ${
                              isLow
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {part.stock} / min {part.minStock}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900 tabular-nums">
                          {formatTry(part.unitPriceTry)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => onAdjustStock(part.id, -1)}
                              disabled={part.stock <= 0}
                              className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                              title="-1"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => onAdjustStock(part.id, 5)}
                              className="px-2 py-1 rounded-md bg-[#0B2147] hover:bg-[#13346B] text-white text-[11px] font-semibold inline-flex items-center gap-0.5"
                              title="+5"
                            >
                              <Plus className="w-3 h-3" />5
                            </button>
                            <button
                              onClick={() => openEditPart(part)}
                              className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                              title={t.edit}
                            >
                              <Pencil className="w-3 h-3" />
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
      )}

      {/* Workshop Part Requests Table */}
      {activeSubRoute === 'parts-requests' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">{t.nav.partsRequests}</h3>
            <p className="text-xs text-slate-500">
              {lang === 'tr'
                ? 'Atölye kanallarında araçlara çıkışı yapılan parça ve bakım iş emirleri'
                : 'Workshop part issuances and active bay maintenance tickets'}
            </p>
          </div>

          {/* Mobile Workshop Request Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {requests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {lang === 'tr' ? 'Henüz kayıtlı bakım / parça talebi bulunmuyor.' : 'No workshop requests recorded yet.'}
              </div>
            ) : (
              requests.map((req) => {
                const nextStatus: PartRequestStatus | null =
                  req.status === 'pending'
                    ? 'installing'
                    : req.status === 'installing'
                    ? 'completed'
                    : null;
                return (
                  <div key={req.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#0B2147]">{req.ticketNo}</span>
                      <StatusBadge status={req.status} />
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      {lang === 'tr' ? req.partNameTr : req.partNameEn}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        <strong className="text-slate-800">{req.plate}</strong> · {req.partSku}
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {req.qty} {lang === 'tr' ? 'adet' : 'pcs'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span>
                        {req.mechanic} · {req.requestDate}
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        {nextStatus && (
                          <button
                            onClick={() => onUpdatePartRequestStatus(req.id, nextStatus)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2147] text-white text-[11px] font-semibold"
                          >
                            <RefreshCw className="w-3 h-3" />
                            {t.actions.advanceStatus}
                          </button>
                        )}
                        <button
                          onClick={() => onDeletePartRequest(req.id)}
                          className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t.tables.ticketNo}</th>
                  <th className="py-3 px-4">{t.tables.plate}</th>
                  <th className="py-3 px-4">{t.tables.sku}</th>
                  <th className="py-3 px-4">{t.tables.partName}</th>
                  <th className="py-3 px-4">{t.tables.qty}</th>
                  <th className="py-3 px-4">{t.tables.mechanic}</th>
                  <th className="py-3 px-4">{t.tables.status}</th>
                  <th className="py-3 px-4">{t.tables.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-xs text-slate-400">
                      {lang === 'tr' ? 'Henüz kayıtlı bakım / parça talebi bulunmuyor.' : 'No workshop requests recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  requests.map((req) => {
                    const nextStatus: PartRequestStatus | null =
                      req.status === 'pending'
                        ? 'installing'
                        : req.status === 'installing'
                        ? 'completed'
                        : null;
                    return (
                      <tr key={req.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#0B2147]">
                          {req.ticketNo}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">{req.plate}</td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">{req.partSku}</td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {lang === 'tr' ? req.partNameTr : req.partNameEn}
                        </td>
                        <td className="py-3.5 px-4 font-bold tabular-nums">{req.qty}</td>
                        <td className="py-3.5 px-4 text-slate-700">
                          <div>{req.mechanic}</div>
                          <div className="text-[11px] text-slate-400">{req.requestDate}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-1.5">
                            {nextStatus && (
                              <button
                                onClick={() => onUpdatePartRequestStatus(req.id, nextStatus)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0B2147] text-white text-[11px] font-semibold"
                              >
                                <RefreshCw className="w-3 h-3" />
                                {t.actions.advanceStatus}
                              </button>
                            )}
                            <button
                              onClick={() => onDeletePartRequest(req.id)}
                              className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                              title={t.delete}
                            >
                              <Trash2 className="w-3 h-3" />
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
      )}

      {/* Issue Part Modal */}
      <Modal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title={t.actions.issuePart}
      >
        <form onSubmit={handleSubmitIssue} className="space-y-4 text-xs">
          {parts.length === 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
              {lang === 'tr'
                ? 'Önce stok kartı ekleyin. Depoda kayıtlı parça olmadan çıkış yapılamaz.'
                : 'Add a spare part stock card first before issuing.'}
            </div>
          )}
          <div>
            <label className="block font-bold text-slate-700 mb-1">{t.tables.partName}</label>
            <select
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              disabled={parts.length === 0}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147] disabled:bg-slate-100"
            >
              {parts.length === 0 ? (
                <option value="">{lang === 'tr' ? 'Kayıtlı parça yok' : 'No parts available'}</option>
              ) : (
                parts.map((p) => (
                  <option key={p.id} value={p.sku}>
                    {p.sku} — {lang === 'tr' ? p.nameTr : p.nameEn} ({p.stock} adet)
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.plate}</label>
              <input
                type="text"
                list="asav-parts-plates"
                required
                value={selectedPlate}
                onChange={(e) => setSelectedPlate(e.target.value)}
                placeholder="54 ABC 123"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
              />
              <datalist id="asav-parts-plates">
                {vehicles.map((v) => (
                  <option key={v.id} value={v.plate}>
                    {v.model}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.qty}</label>
              <input
                type="number"
                min={1}
                max={10}
                value={issueQty}
                onChange={(e) => setIssueQty(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">{t.tables.mechanic}</label>
            <input
              type="text"
              list="asav-parts-mechanics"
              required
              value={mechanic}
              onChange={(e) => setMechanic(e.target.value)}
              placeholder={lang === 'tr' ? 'Teknisyen adı soyadı' : 'Technician full name'}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-[#0B2147]"
            />
            <datalist id="asav-parts-mechanics">
              {mechanicOptions.map((m) => (
                <option key={m.id} value={m.name} />
              ))}
            </datalist>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIssueModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              disabled={parts.length === 0}
              className="px-4 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] disabled:opacity-50 text-white font-bold"
            >
              {t.actions.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Part Add/Edit Modal */}
      <Modal
        open={partModalOpen}
        onClose={() => setPartModalOpen(false)}
        title={editingPartId ? `${t.edit}: ${partForm.sku}` : t.addNew}
      >
        <form onSubmit={handleSavePart} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.sku}</label>
              <input
                type="text"
                required
                value={partForm.sku}
                onChange={(e) => setPartForm({ ...partForm, sku: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.category}</label>
              <select
                value={partForm.category}
                onChange={(e) =>
                  setPartForm({ ...partForm, category: e.target.value as PartCategory })
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="filter">{t.categories.filter}</option>
                <option value="brake">{t.categories.brake}</option>
                <option value="engine">{t.categories.engine}</option>
                <option value="drivetrain">{t.categories.drivetrain}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">{t.tables.partName}</label>
            <input
              type="text"
              required
              value={partForm.nameTr}
              onChange={(e) => setPartForm({ ...partForm, nameTr: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.compatible}</label>
              <input
                type="text"
                value={partForm.compatibleModels}
                onChange={(e) => setPartForm({ ...partForm, compatibleModels: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.binLocation}</label>
              <input
                type="text"
                value={partForm.binLocation}
                onChange={(e) => setPartForm({ ...partForm, binLocation: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Stok</label>
              <input
                type="number"
                min={0}
                value={partForm.stock}
                onChange={(e) => setPartForm({ ...partForm, stock: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.unitPrice} (₺)</label>
              <input
                type="number"
                min={0}
                value={partForm.unitPriceTry}
                onChange={(e) => setPartForm({ ...partForm, unitPriceTry: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingPartId ? (
              <button
                type="button"
                onClick={() => {
                  onDeletePart(editingPartId);
                  setPartModalOpen(false);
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
                onClick={() => setPartModalOpen(false)}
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
        entity="parts"
        defaultPartCategory={activeSubRoute === 'parts-mechanical' ? 'brake' : 'filter'}
        title={`${t.importExcel} · ${t.nav.parts}`}
        onImport={(list, mode) => onImportParts(list as SparePart[], mode)}
      />
    </div>
  );
};
