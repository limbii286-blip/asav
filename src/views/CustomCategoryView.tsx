import React, { useMemo, useRef, useState } from 'react';
import {
  Table2,
  Plus,
  Pencil,
  Trash2,
  Search,
  Upload,
  FileSpreadsheet,
  Check,
  X,
} from 'lucide-react';
import { CustomCategory } from '../types';
import { useLanguage } from '../i18n/translations';
import { Modal } from '../components/common/Modal';
import { exportSheetToExcel } from '../utils/excel';
import { readRawTableFromFile } from '../utils/aiDataEngine';

interface CustomCategoryViewProps {
  category: CustomCategory;
  onUpdateCategory: (id: string, patch: Partial<CustomCategory>) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export const CustomCategoryView: React.FC<CustomCategoryViewProps> = ({
  category,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const { lang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(category.name);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [rowModalOpen, setRowModalOpen] = useState(false);
  const [editingRowIdx, setEditingRowIdx] = useState<number | null>(null);
  const [rowForm, setRowForm] = useState<Record<string, string>>({});
  const [newColName, setNewColName] = useState('');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return category.rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        if (!q) return true;
        return category.columns.some((col) =>
          String(row[col] ?? '')
            .toLowerCase()
            .includes(q)
        );
      });
  }, [category.rows, category.columns, search]);

  const handleSaveName = async () => {
    const clean = nameDraft.trim();
    if (!clean) return;
    await onUpdateCategory(category.id, { name: clean });
    setRenaming(false);
  };

  const openNewRow = () => {
    setEditingRowIdx(null);
    const blank: Record<string, string> = {};
    category.columns.forEach((c) => {
      blank[c] = '';
    });
    setRowForm(blank);
    setNewColName('');
    setRowModalOpen(true);
  };

  const openEditRow = (idx: number, row: Record<string, string>) => {
    setEditingRowIdx(idx);
    const copy: Record<string, string> = {};
    category.columns.forEach((c) => {
      copy[c] = String(row[c] ?? '');
    });
    setRowForm(copy);
    setNewColName('');
    setRowModalOpen(true);
  };

  const handleSaveRow = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCols = [...category.columns];
    const cleanCol = newColName.trim();
    if (cleanCol && !nextCols.includes(cleanCol)) {
      nextCols.push(cleanCol);
    }
    const nextRows = [...category.rows];
    if (editingRowIdx !== null) {
      nextRows[editingRowIdx] = rowForm;
    } else {
      nextRows.unshift(rowForm);
    }
    await onUpdateCategory(category.id, {
      columns: nextCols,
      rows: nextRows,
    });
    setRowModalOpen(false);
  };

  const handleDeleteRow = async (idx: number) => {
    const nextRows = category.rows.filter((_, i) => i !== idx);
    await onUpdateCategory(category.id, { rows: nextRows });
    setRowModalOpen(false);
  };

  const handleUploadExcel = async (file: File | undefined | null) => {
    if (!file) return;
    const raw = await readRawTableFromFile(file);
    if (raw.rows.length === 0) return;
    const mergedCols = Array.from(new Set([...category.columns, ...raw.columns]));
    await onUpdateCategory(category.id, {
      columns: mergedCols,
      rows: [...raw.rows, ...category.rows],
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0B2147] text-white flex items-center justify-center shrink-0">
            <Table2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            {renaming ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2.5 py-1 text-sm font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="p-1.5 rounded-lg bg-emerald-600 text-white"
                  title={t.actions.save}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(category.name);
                    setRenaming(false);
                  }}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-700"
                  title={t.actions.cancel}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 truncate">
                  {category.name}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold tabular-nums">
                  {category.rows.length} {lang === 'tr' ? 'kayıt' : 'records'}
                </span>
              </div>
            )}
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'tr'
                ? 'Özel kategori tablosu · Anlık bulut kayıt ve Excel uyumlu'
                : 'Custom category table · Cloud synced & Excel ready'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!renaming && (
            <button
              type="button"
              onClick={() => {
                setNameDraft(category.name);
                setRenaming(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              <Pencil className="w-3.5 h-3.5" />
              {lang === 'tr' ? 'Yeniden Adlandır' : 'Rename'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {lang === 'tr' ? 'Kategoriyi Sil' : 'Delete Category'}
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'tr' ? 'Tabloda ara...' : 'Search records...'}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2147]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.json"
              className="hidden"
              onChange={(e) => handleUploadExcel(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2147] text-xs font-bold shadow-sm transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.importExcel}
            </button>
            <button
              type="button"
              onClick={() =>
                exportSheetToExcel(
                  category.name,
                  `ASAV-${category.name.replace(/\s+/g, '-')}-${new Date()
                    .toISOString()
                    .slice(0, 10)}.xlsx`,
                  filteredRows.map((x) => x.row)
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {t.exportExcel}
            </button>
            <button
              type="button"
              onClick={openNewRow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.addNew}
            </button>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredRows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {lang === 'tr' ? 'Bu kategoride henüz kayıt bulunmuyor.' : 'No records yet.'}
            </div>
          ) : (
            filteredRows.map(({ row, idx }) => (
              <div key={idx} className="p-4 space-y-2">
                <div className="space-y-1">
                  {category.columns.map((col) => (
                    <div key={col} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 font-semibold">{col}:</span>
                      <span className="text-slate-900 font-bold text-right truncate max-w-[65%]">
                        {row[col] || '—'}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditRow(idx, row)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-semibold"
                  >
                    <Pencil className="w-3 h-3" />
                    {t.edit}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {category.columns.map((col) => (
                  <th key={col} className="py-3 px-4 whitespace-nowrap">
                    {col}
                  </th>
                ))}
                <th className="py-3 px-4">{t.tables.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, category.columns.length + 1)}
                    className="py-10 px-4 text-center text-xs text-slate-400"
                  >
                    {lang === 'tr' ? 'Bu kategoride henüz kayıt bulunmuyor.' : 'No records yet.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ row, idx }) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {category.columns.map((col) => (
                      <td key={col} className="py-3.5 px-4 text-slate-800 font-medium">
                        {row[col] || '—'}
                      </td>
                    ))}
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => openEditRow(idx, row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#0B2147] text-slate-700 hover:text-white text-[11px] font-semibold transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        {t.edit}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Row Modal */}
      <Modal
        open={rowModalOpen}
        onClose={() => setRowModalOpen(false)}
        title={editingRowIdx !== null ? t.edit : t.addNew}
      >
        <form onSubmit={handleSaveRow} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {category.columns.map((col) => (
              <div key={col}>
                <label className="block font-bold text-slate-700 mb-1">{col}</label>
                <input
                  type="text"
                  value={rowForm[col] ?? ''}
                  onChange={(e) => setRowForm({ ...rowForm, [col]: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block font-bold text-slate-500 mb-1">
              {lang === 'tr' ? 'Yeni Sütun Ekle (İsteğe Bağlı)' : 'Add New Column (Optional)'}
            </label>
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder={lang === 'tr' ? 'Örn: Açıklama' : 'e.g. Notes'}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingRowIdx !== null ? (
              <button
                type="button"
                onClick={() => handleDeleteRow(editingRowIdx)}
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
                onClick={() => setRowModalOpen(false)}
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

      {/* Delete Category Confirm Modal */}
      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title={lang === 'tr' ? 'Kategoriyi Sil' : 'Delete Category'}
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700 leading-relaxed">
            {lang === 'tr'
              ? `"${category.name}" kategorisi ve içindeki ${category.rows.length} kayıt kalıcı olarak silinecek. Emin misiniz?`
              : `Delete "${category.name}" and all ${category.rows.length} records?`}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={async () => {
                setDeleteConfirmOpen(false);
                await onDeleteCategory(category.id);
              }}
              className="px-4 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white font-bold"
            >
              {t.delete}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
