import { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { PartCategory } from '../../types';
import { useLanguage } from '../../i18n/translations';
import {
  downloadImportTemplate,
  ENTITY_COLUMNS,
  ImportEntityType,
  ImportPreviewResult,
  parseImportFile,
} from '../../utils/excelImport';

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  entity: ImportEntityType;
  title: string;
  defaultPartCategory?: PartCategory;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onImport: (items: any[], mode: 'append' | 'replace') => Promise<void> | void;
}

export function ExcelImportModal({
  open,
  onClose,
  entity,
  title,
  defaultPartCategory = 'filter',
  onImport,
}: ExcelImportModalProps) {
  const { lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);

  const spec = ENTITY_COLUMNS[entity];
  const expectedHeaders = lang === 'tr' ? spec.headersTr : spec.headersEn;

  const resetAndClose = () => {
    setDragging(false);
    setParsing(false);
    setImporting(false);
    setFileName(null);
    setMode('append');
    setError(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  };

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setParsing(true);
    setFileName(file.name);
    try {
      const res = await parseImportFile(file, entity, defaultPartCategory);
      setPreview(res);
      if (res.items.length === 0) {
        setError(
          lang === 'tr'
            ? 'Dosyada eşleşen geçerli kayıt bulunamadı. Örnek şablon sütunlarını kontrol edin.'
            : 'No valid matching records found. Check expected template columns.'
        );
      }
    } catch {
      setPreview(null);
      setError(
        lang === 'tr'
          ? 'Dosya okunamadı. Geçerli bir .xlsx, .xls veya .csv dosyası seçin.'
          : 'Could not read file. Please choose a valid .xlsx, .xls, or .csv file.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.items.length === 0) return;
    setImporting(true);
    try {
      await onImport(preview.items, mode);
      resetAndClose();
    } catch {
      setError(
        lang === 'tr'
          ? 'Veriler kaydedilirken bir hata oluştu.'
          : 'Failed to save imported records.'
      );
      setImporting(false);
    }
  };

  return (
    <Modal open={open} onClose={resetAndClose} title={title}>
      <div className="space-y-4 text-xs">
        {/* Template Download Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-slate-600">
            <div className="font-bold text-slate-800">
              {lang === 'tr' ? 'Hazır Excel Şablonu' : 'Ready Excel Template'}
            </div>
            <div className="text-[11px] text-slate-500">
              {lang === 'tr'
                ? 'Kendi dosyanızı da yükleyebilirsiniz; benzer sütunlar otomatik tanınır.'
                : 'You can also upload your own file; similar headers are auto-matched.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => downloadImportTemplate(entity, lang)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[#0B2147] font-bold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {lang === 'tr' ? 'Örnek Şablon İndir (.xlsx)' : 'Download Template (.xlsx)'}
          </button>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragging
              ? 'border-[#0B2147] bg-blue-50/70'
              : 'border-slate-300 hover:border-[#0B2147] bg-slate-50/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="w-10 h-10 mx-auto rounded-xl bg-[#0B2147]/10 text-[#0B2147] flex items-center justify-center mb-2">
            {parsing ? (
              <FileSpreadsheet className="w-5 h-5 animate-pulse" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
          </div>
          <p className="font-bold text-slate-800">
            {fileName
              ? fileName
              : lang === 'tr'
              ? 'Excel (.xlsx, .xls) veya CSV dosyanızı buraya sürükleyin veya seçin'
              : 'Drag & drop or choose your Excel (.xlsx, .xls) or CSV file'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {parsing
              ? lang === 'tr'
                ? 'Dosya okunuyor ve sütunlar eşleştiriliyor...'
                : 'Parsing file and matching columns...'
              : lang === 'tr'
              ? 'Türkçe / İngilizce başlıklar otomatik algılanır'
              : 'Turkish & English headers auto-detected'}
          </p>
        </div>

        {/* Expected Columns Tags */}
        <div>
          <div className="text-[11px] font-bold text-slate-500 mb-1.5">
            {lang === 'tr' ? 'Desteklenen Sütunlar:' : 'Supported Columns:'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {expectedHeaders.map((h) => (
              <span
                key={h}
                className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10.5px] font-semibold text-slate-700"
              >
                {h}
              </span>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Live Preview */}
        {preview && preview.items.length > 0 && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {lang === 'tr'
                  ? `${preview.items.length} kayıt algılandı`
                  : `${preview.items.length} records detected`}
              </span>
              {preview.skippedRows > 0 && (
                <span className="text-[11px] text-amber-700 font-semibold">
                  {lang === 'tr'
                    ? `${preview.skippedRows} boş/eksik satır atlandı`
                    : `${preview.skippedRows} empty rows skipped`}
                </span>
              )}
            </div>

            {/* Append vs Replace */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setMode('append')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                  mode === 'append'
                    ? 'bg-[#0B2147] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'tr' ? 'Mevcut Listeye Ekle' : 'Append to Existing'}
              </button>
              <button
                type="button"
                onClick={() => setMode('replace')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                  mode === 'replace'
                    ? 'bg-[#A81B33] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'tr' ? 'Mevcut Listeyi Değiştir' : 'Replace Existing'}
              </button>
            </div>

            {/* Preview First 5 Rows */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                {lang === 'tr'
                  ? `Önizleme (İlk ${Math.min(5, preview.items.length)} Kayıt)`
                  : `Preview (First ${Math.min(5, preview.items.length)} Records)`}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-500">
                      {spec.previewCols.map((col) => (
                        <th key={col.key} className="py-2 px-2.5 font-bold whitespace-nowrap">
                          {lang === 'tr' ? col.labelTr : col.labelEn}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.items.slice(0, 5).map((row, idx) => (
                      <tr key={idx}>
                        {spec.previewCols.map((col) => (
                          <td key={col.key} className="py-2 px-2.5 text-slate-800 whitespace-nowrap">
                            {String(row[col.key] ?? '—') || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={resetAndClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
          >
            {lang === 'tr' ? 'İptal' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={!preview || preview.items.length === 0 || importing}
            onClick={handleConfirmImport}
            className="px-4 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] disabled:opacity-50 text-white font-bold"
          >
            {importing
              ? lang === 'tr'
                ? 'Aktarılıyor...'
                : 'Importing...'
              : lang === 'tr'
              ? 'Sisteme Aktar & Kaydet'
              : 'Import & Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
