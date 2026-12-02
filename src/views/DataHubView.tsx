import React, { useRef, useState } from 'react';
import {
  Sparkles,
  Upload,
  Send,
  Paperclip,
  X,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  ArrowRight,
  Settings2,
  Bot,
  User,
  RotateCcw,
  Tag,
  Table2,
  Wifi,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import {
  AiConfig,
  CategoryLabelOverrides,
  CustomCategory,
  DashboardSnapshot,
  NavRoute,
} from '../types';
import { useLanguage } from '../i18n/translations';
import { Modal } from '../components/common/Modal';
import {
  downloadImportTemplate,
  ENTITY_COLUMNS,
  ImportEntityType,
} from '../utils/excelImport';
import {
  analyzeUploadAndChat,
  DataAnalysisResult,
  RENAMABLE_NAV_KEYS,
  testGeminiConnection,
} from '../utils/aiDataEngine';

interface DataHubViewProps {
  counts: Record<ImportEntityType, number>;
  snapshot?: DashboardSnapshot;
  aiConfig: AiConfig;
  customCategories: CustomCategory[];
  categoryLabels: CategoryLabelOverrides;
  onCommitImport: (
    target: ImportEntityType,
    items: Record<string, unknown>[],
    mode: 'append' | 'replace'
  ) => Promise<void>;
  onRenameCategory: (navKey: string, newLabel: string) => Promise<void>;
  onResetCategoryLabels: () => Promise<void>;
  onCreateCustomCategory: (
    name: string,
    columns: string[],
    rows: Array<Record<string, string>>
  ) => Promise<string>;
  onAppendCustomCategory: (
    id: string,
    columns: string[],
    rows: Array<Record<string, string>>,
    mode: 'append' | 'replace'
  ) => Promise<void>;
  onExecuteAiAction?: (
    analysis: DataAnalysisResult
  ) => Promise<{ ok: boolean; createdCustomId?: string; prevSnapshot?: DashboardSnapshot }>;
  onRestoreSnapshot?: (prev: DashboardSnapshot) => Promise<void>;
  onSaveAiConfig: (cfg: AiConfig) => Promise<void>;
  onNavigate: (route: NavRoute) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  fileName?: string;
  analysis?: DataAnalysisResult;
  committed?: boolean;
  autoApplied?: boolean;
  committing?: boolean;
  createdCustomId?: string;
  undoSnapshot?: DashboardSnapshot;
  undone?: boolean;
}

const TARGET_ROUTES: Record<ImportEntityType, NavRoute> = {
  shipments: 'transport-shipments',
  vehicles: 'transport-fleet',
  payments: 'payments',
  personnel: 'personnel',
  compliance: 'insurance',
  taxSgk: 'tax-sgk',
  parts: 'parts-filters',
};

const QUICK_PROMPTS_TR = [
  {
    label: 'Üst Duyuru Yayınla',
    text: 'Üst duyuru ekle: Kasım ayı tüm araç muayene ve K1 belgeleri günceldir.',
  },
  {
    label: 'Kategoriyi Yeniden Adlandır',
    text: 'Aktif Seferler adını Kasım Ayı Seferleri yap',
  },
  {
    label: 'Yeni Özel Kategori Oluştur',
    text: 'Kasım Ayı Seferleri adında yeni kategori oluştur',
  },
  {
    label: 'Sefer Ekle (Doğal Metin)',
    text: "54 ABC 123 plakalı araç Ahmet Yılmaz ile Sakarya'dan İstanbul Ambarlı'ya 20 ton yedek parça taşıyor, navlun 35.000 TL yolda",
  },
  {
    label: 'Fatura / Ödeme Ekle',
    text: 'FT-2026-102 ABC Lojistik 125.000 TL navlun alacağı, vade 15.12.2026 bekliyor',
  },
];

export const DataHubView: React.FC<DataHubViewProps> = ({
  counts,
  snapshot,
  aiConfig,
  customCategories,
  categoryLabels,
  onCommitImport,
  onRenameCategory,
  onResetCategoryLabels,
  onCreateCustomCategory,
  onAppendCustomCategory,
  onExecuteAiAction,
  onRestoreSnapshot,
  onSaveAiConfig,
  onNavigate,
}) => {
  const fullAuthority = aiConfig.fullAuthority !== false;
  const { lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [inputText, setInputText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cfgForm, setCfgForm] = useState<AiConfig>(aiConfig);
  const [testingApi, setTestingApi] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'tr'
          ? 'Merhaba! Buradan dosya yükleyebilir, Türkçe yazarak veri ekleyebilir, mevcut kategorilerin adını değiştirebilir (ör. "Aktif Seferler adını Kasım Ayı Seferleri yap") veya kendi Excel sütunlarınızla yepyeni bir özel kategori oluşturabilirsiniz.'
          : 'Hello! Upload files, enter natural instructions, rename existing categories, or create brand-new custom categories from your spreadsheets.',
    },
  ]);

  const categoryLabelsMap: Record<ImportEntityType, string> = {
    shipments:
      categoryLabels.transportShipments ||
      (lang === 'tr' ? 'Aktif Seferler & Yükler' : 'Active Shipments'),
    vehicles:
      categoryLabels.transportFleet ||
      (lang === 'tr' ? 'Filo & Araç Durumu' : 'Fleet & Vehicles'),
    payments: categoryLabels.payments || (lang === 'tr' ? 'Ödemeler & Finans' : 'Payments & Ledger'),
    personnel: categoryLabels.personnel || (lang === 'tr' ? 'Personel' : 'Personnel'),
    compliance:
      categoryLabels.insurance || (lang === 'tr' ? 'Sigorta - Muayene' : 'Insurance & Inspection'),
    taxSgk: categoryLabels.taxSgk || (lang === 'tr' ? 'SSK - Maliye' : 'SGK & Tax Office'),
    parts: categoryLabels.partsFilters || (lang === 'tr' ? 'DAF Parça' : 'DAF Spare Parts'),
  };

  const scrollToBottom = () => {
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleAnalyze = async () => {
    const trimmed = inputText.trim();
    if (!trimmed && !attachedFile) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed || (lang === 'tr' ? 'Yüklenen dosyayı analiz et.' : 'Analyze attached file.'),
      fileName: attachedFile?.name,
    };
    const fileToParse = attachedFile;
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setAnalyzing(true);
    scrollToBottom();

    try {
      const analysis = await analyzeUploadAndChat({
        message: trimmed,
        file: fileToParse,
        aiConfig,
        lang,
        customCategories,
        categoryLabels,
        history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        counts,
        snapshot,
      });

      let committed = false;
      let autoApplied = false;
      let createdCustomId: string | undefined;
      let undoSnapshot: DashboardSnapshot | undefined;

      if (
        fullAuthority &&
        canCommitAnalysis(analysis) &&
        !analysis.requiresConfirmation &&
        onExecuteAiAction
      ) {
        const res = await onExecuteAiAction(analysis);
        if (res.ok) {
          committed = true;
          autoApplied = true;
          createdCustomId = res.createdCustomId;
          undoSnapshot = res.prevSnapshot;
        }
      }

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: lang === 'tr' ? analysis.summaryTr : analysis.summaryEn,
        analysis,
        committed,
        autoApplied,
        createdCustomId,
        undoSnapshot,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'tr'
              ? 'Veri analiz edilirken bir sorun oluştu. Dosya biçimini veya metni kontrol edip tekrar deneyin.'
              : 'Could not analyze input. Please verify file format or text.',
        },
      ]);
    } finally {
      setAnalyzing(false);
      scrollToBottom();
    }
  };

  const updateAnalysisField = (
    msgId: string,
    patch: Partial<
      Pick<DataAnalysisResult, 'target' | 'mode' | 'renameNewLabel' | 'customCategoryName'>
    >
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.analysis ? { ...m, analysis: { ...m.analysis, ...patch } } : m
      )
    );
  };

  const handleCommitCard = async (msgId: string) => {
    const targetMsg = messages.find((m) => m.id === msgId);
    if (!targetMsg?.analysis) return;
    const a = targetMsg.analysis;

    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, committing: true } : m)));
    try {
      let createdCustomId: string | undefined;
      let undoSnapshot: DashboardSnapshot | undefined;

      if (onExecuteAiAction) {
        const res = await onExecuteAiAction(a);
        createdCustomId = res.createdCustomId;
        undoSnapshot = res.prevSnapshot;
      } else if (a.action === 'rename_category' && a.renameNavKey && a.renameNewLabel) {
        await onRenameCategory(a.renameNavKey, a.renameNewLabel);
      } else if (a.action === 'rename_and_import' && a.renameNavKey && a.renameNewLabel) {
        await onRenameCategory(a.renameNavKey, a.renameNewLabel);
        if (a.items.length > 0) {
          await onCommitImport(a.target, a.items, a.mode);
        }
      } else if (a.action === 'create_custom_category' && a.customCategoryName) {
        createdCustomId = await onCreateCustomCategory(
          a.customCategoryName,
          a.customColumns || [],
          a.customRows || []
        );
      } else if (a.action === 'append_custom_category' && a.customCategoryId) {
        await onAppendCustomCategory(
          a.customCategoryId,
          a.customColumns || [],
          a.customRows || [],
          a.mode
        );
        createdCustomId = a.customCategoryId;
      } else if (a.items.length > 0) {
        await onCommitImport(a.target, a.items, a.mode);
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, committing: false, committed: true, createdCustomId, undoSnapshot }
            : m
        )
      );
    } catch {
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, committing: false } : m)));
    }
  };

  const handleUndoCard = async (msgId: string) => {
    const targetMsg = messages.find((m) => m.id === msgId);
    if (!targetMsg?.undoSnapshot || !onRestoreSnapshot) return;
    await onRestoreSnapshot(targetMsg.undoSnapshot);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, undone: true } : m))
    );
  };

  const canCommitAnalysis = (a: DataAnalysisResult): boolean => {
    if (a.action === 'chat') {
      return false;
    }
    if (a.action === 'rename_category' || a.action === 'rename_and_import') {
      return Boolean(a.renameNavKey && a.renameNewLabel?.trim());
    }
    if (a.action === 'create_custom_category') {
      return Boolean(a.customCategoryName?.trim());
    }
    if (a.action === 'append_custom_category') {
      return Boolean(a.customCategoryId && a.customRows && a.customRows.length > 0);
    }
    if (a.action === 'update_records') {
      return Boolean(a.recordUpdates && a.recordUpdates.length > 0);
    }
    if (a.action === 'delete_records') {
      return Boolean(a.deleteSpec);
    }
    if (a.action === 'manage_custom_category') {
      return Boolean(a.customCategoryOp?.customCategoryId);
    }
    if (a.action === 'update_profile') {
      return Boolean(a.profilePatch);
    }
    if (a.action === 'update_site_settings') {
      return Boolean(a.siteConfigPatch);
    }
    return a.items.length > 0;
  };

  const getModuleRoute = (msg: ChatMessage): NavRoute => {
    if (msg.createdCustomId) return `custom:${msg.createdCustomId}`;
    const a = msg.analysis;
    if (!a) return 'dashboard';
    if (a.renameNavKey === 'transportRoutes') return 'transport-routes';
    if (a.renameNavKey === 'transportTrio') return 'transport-trio';
    if (a.renameNavKey === 'partsMechanical') return 'parts-mechanical';
    if (a.renameNavKey === 'partsRequests') return 'parts-requests';
    return TARGET_ROUTES[a.target];
  };

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B2147] to-[#A81B33] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {lang === 'tr' ? 'Akıllı Veri Yükleme & Asistan' : 'Smart Data Upload & AI Assistant'}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#0B2147] text-white">
                {lang === 'tr' ? 'Türkçe AI Analiz' : 'Turkish AI Parser'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  aiConfig.enabled && aiConfig.geminiApiKey
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-blue-50 text-[#0B2147] border-blue-200'
                }`}
              >
                {aiConfig.enabled && aiConfig.geminiApiKey
                  ? `Gemini AI Aktif (${aiConfig.model || 'gemini-3.5-flash-lite'})`
                  : lang === 'tr'
                  ? 'Yerel Akıllı Motor Aktif'
                  : 'Local Smart Engine Active'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'tr'
                ? 'Dosya yükleyin, Türkçe yazın, kategori adlarını değiştirin veya yeni özel kategori oluşturun.'
                : 'Upload files, write Turkish commands, rename categories, or create custom categories.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onSaveAiConfig({
                ...aiConfig,
                model: 'gemini-3.5-flash-lite',
                fullAuthority: !fullAuthority,
              })
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
              fullAuthority
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
            }`}
            title={
              lang === 'tr'
                ? 'Açıkken AI site ve veri düzenlemelerini otomatik uygular (Geri Al ile).'
                : 'When enabled, AI auto-applies site & data edits with 1-click Undo.'
            }
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {fullAuthority
              ? lang === 'tr'
                ? 'Tam Yetki Aktif (Otonom)'
                : 'Full Authority (Auto)'
              : lang === 'tr'
              ? 'Onaylı Mod'
              : 'Confirm Mode'}
          </button>
          {Object.keys(categoryLabels).length > 0 && (
            <button
              type="button"
              onClick={onResetCategoryLabels}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === 'tr' ? 'Varsayılan İsimlere Sıfırla' : 'Reset Category Names'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCfgForm({
                ...aiConfig,
                model: 'gemini-3.5-flash-lite',
                enabled: aiConfig.enabled || Boolean(aiConfig.geminiApiKey.trim()),
              });
              setTestResult(null);
              setSettingsOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5" />
            {lang === 'tr' ? 'AI API Ayarları' : 'AI API Settings'}
          </button>
        </div>
      </div>

      {/* 12-Col Split: Upload & Templates (5) + Chat & Live Preview (7) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Column */}
        <div className="xl:col-span-5 space-y-5">
          {/* File Dropzone Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {lang === 'tr' ? '1. Dosya Yükle (İsteğe Bağlı)' : '1. Upload File (Optional)'}
            </h3>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) setAttachedFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragging
                  ? 'border-[#0B2147] bg-blue-50/70'
                  : 'border-slate-300 hover:border-[#0B2147] bg-slate-50/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.txt,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setAttachedFile(f);
                }}
              />
              <div className="w-10 h-10 mx-auto rounded-xl bg-[#0B2147]/10 text-[#0B2147] flex items-center justify-center mb-2">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-slate-800">
                {lang === 'tr'
                  ? 'Excel (.xlsx, .xls), CSV, TXT veya JSON sürükleyin / seçin'
                  : 'Drag & drop or select Excel, CSV, TXT, or JSON'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {lang === 'tr'
                  ? 'Sütunlar ve hedef kategori otomatik algılanır'
                  : 'Headers and target category are auto-detected'}
              </p>
            </div>

            {attachedFile && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <span className="flex items-center gap-2 font-bold text-emerald-800 truncate">
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span className="truncate">{attachedFile.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAttachedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="p-1 rounded hover:bg-emerald-100 text-emerald-700"
                  aria-label="Remove file"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Quick Example Chips */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              {lang === 'tr' ? 'Hızlı Örnek Komutlar' : 'Quick Prompt Examples'}
            </h3>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS_TR.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => setInputText(q.text)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-[#0B2147] text-slate-700 hover:text-white text-[11px] font-semibold transition-colors text-left"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Categories & Ready Templates */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {lang === 'tr' ? 'Kategoriler & Hazır Şablonlar' : 'Categories & Templates'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
              {(Object.keys(categoryLabelsMap) as ImportEntityType[]).map((key) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 truncate">
                      {categoryLabelsMap[key]}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {counts[key]} {lang === 'tr' ? 'kayıt' : 'records'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadImportTemplate(key, lang)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[#0B2147] text-[11px] font-bold shrink-0"
                  >
                    <Download className="w-3 h-3" />
                    {lang === 'tr' ? 'Şablon' : 'Template'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Chat Stream */}
        <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden min-h-[520px] xl:h-[680px]">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#0B2147]" />
              <span className="text-xs font-bold text-slate-900">
                {lang === 'tr' ? 'Veri Analiz & Yerleştirme Sohbeti' : 'Data Analysis & Routing Chat'}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {lang === 'tr' ? 'Enter: Gönder · Shift+Enter: Yeni Satır' : 'Enter: Send'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg bg-[#0B2147] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[92%] sm:max-w-[85%] space-y-2.5 ${
                    msg.role === 'user'
                      ? 'bg-[#0B2147] text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-2xl rounded-tl-sm p-3.5 text-xs w-full'
                  }`}
                >
                  {msg.fileName && (
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/15 text-[11px] font-semibold mb-1">
                      <FileSpreadsheet className="w-3 h-3" />
                      {msg.fileName}
                    </div>
                  )}
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  {msg.analysis?.action === 'chat' && msg.analysis?.engine === 'gemini-ai' && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold text-[10px]">
                        Gemini 3.5 Flash-Lite
                      </span>
                    </div>
                  )}

                  {/* Action-Aware Preview Card */}
                  {msg.analysis && canCommitAnalysis(msg.analysis) && (
                    <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-3 shadow-sm">
                      {/* Rename Banner */}
                      {(msg.analysis.action === 'rename_category' ||
                        msg.analysis.action === 'rename_and_import') && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                            <Tag className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'tr' ? 'Kategori Adı Değişikliği:' : 'Category Rename:'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2 py-0.5 rounded bg-white border border-amber-200 text-slate-600 line-through">
                              {msg.analysis.renameOldLabel ||
                                RENAMABLE_NAV_KEYS.find((k) => k.key === msg.analysis?.renameNavKey)
                                  ?.defaultTr}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-amber-700" />
                            <input
                              type="text"
                              disabled={msg.committed}
                              value={msg.analysis.renameNewLabel || ''}
                              onChange={(e) =>
                                updateAnalysisField(msg.id, { renameNewLabel: e.target.value })
                              }
                              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-[#0B2147] text-xs"
                            />
                          </div>
                        </div>
                      )}

                      {/* Custom Category Banner */}
                      {(msg.analysis.action === 'create_custom_category' ||
                        msg.analysis.action === 'append_custom_category') && (
                        <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B2147]">
                              <Table2 className="w-3.5 h-3.5" />
                              {msg.analysis.action === 'create_custom_category'
                                ? lang === 'tr'
                                  ? 'Yeni Özel Kategori'
                                  : 'New Custom Category'
                                : lang === 'tr'
                                ? 'Mevcut Özel Kategoriye Ekle'
                                : 'Append to Custom Category'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-blue-200 text-[10.5px] font-bold text-[#0B2147]">
                              {(msg.analysis.customRows || []).length}{' '}
                              {lang === 'tr' ? 'satır' : 'rows'}
                            </span>
                          </div>
                          {msg.analysis.action === 'create_custom_category' && (
                            <input
                              type="text"
                              disabled={msg.committed}
                              value={msg.analysis.customCategoryName || ''}
                              onChange={(e) =>
                                updateAnalysisField(msg.id, { customCategoryName: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-blue-300 bg-white font-bold text-[#0B2147] text-xs"
                            />
                          )}
                          {msg.analysis.customColumns && msg.analysis.customColumns.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {msg.analysis.customColumns.map((c) => (
                                <span
                                  key={c}
                                  className="px-2 py-0.5 rounded bg-white border border-blue-200 text-[10px] font-semibold text-slate-700"
                                >
                                  {c}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Standard Import Header Controls */}
                      {(msg.analysis.action === 'import_standard' ||
                        (msg.analysis.action === 'rename_and_import' &&
                          msg.analysis.items.length > 0)) && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[11px]">
                              {msg.analysis.items.length} {lang === 'tr' ? 'kayıt' : 'records'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold text-[10.5px]">
                              {msg.analysis.engine === 'gemini-ai'
                                ? 'Gemini AI'
                                : 'Türkçe Akıllı Motor'}
                            </span>
                          </div>
                          <select
                            value={msg.analysis.target}
                            disabled={msg.committed}
                            onChange={(e) =>
                              updateAnalysisField(msg.id, {
                                target: e.target.value as ImportEntityType,
                              })
                            }
                            className="border border-slate-300 rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#0B2147] bg-white"
                          >
                            {(Object.keys(categoryLabelsMap) as ImportEntityType[]).map((k) => (
                              <option key={k} value={k}>
                                {categoryLabelsMap[k]}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {msg.analysis.appliedRules.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.analysis.appliedRules.map((rule) => (
                            <span
                              key={rule}
                              className="px-2 py-0.5 rounded bg-blue-50 text-[#0B2147] border border-blue-200 text-[10.5px] font-semibold"
                            >
                              {rule}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Append vs Replace */}
                      {!msg.committed &&
                        msg.analysis.action !== 'rename_category' &&
                        msg.analysis.action !== 'create_custom_category' && (
                          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 border border-slate-200">
                            <button
                              type="button"
                              onClick={() => updateAnalysisField(msg.id, { mode: 'append' })}
                              className={`py-1 rounded text-[11px] font-bold transition-colors ${
                                msg.analysis.mode === 'append'
                                  ? 'bg-[#0B2147] text-white'
                                  : 'text-slate-600'
                              }`}
                            >
                              {lang === 'tr' ? 'Mevcut Listeye Ekle' : 'Append'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateAnalysisField(msg.id, { mode: 'replace' })}
                              className={`py-1 rounded text-[11px] font-bold transition-colors ${
                                msg.analysis.mode === 'replace'
                                  ? 'bg-[#A81B33] text-white'
                                  : 'text-slate-600'
                              }`}
                            >
                              {lang === 'tr' ? 'Listeyi Değiştir' : 'Replace'}
                            </button>
                          </div>
                        )}

                      {/* Standard Preview Table */}
                      {msg.analysis.items.length > 0 && (
                        <div className="border border-slate-200 rounded-lg overflow-x-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                                {ENTITY_COLUMNS[msg.analysis.target].previewCols.map((col) => (
                                  <th key={col.key} className="py-1.5 px-2 font-bold whitespace-nowrap">
                                    {lang === 'tr' ? col.labelTr : col.labelEn}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {msg.analysis.items.slice(0, 5).map((row, idx) => (
                                <tr key={idx}>
                                  {ENTITY_COLUMNS[msg.analysis!.target].previewCols.map((col) => (
                                    <td
                                      key={col.key}
                                      className="py-1.5 px-2 text-slate-800 whitespace-nowrap"
                                    >
                                      {String(row[col.key] ?? '—') || '—'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Custom Category Preview Table */}
                      {msg.analysis.customRows &&
                        msg.analysis.customRows.length > 0 &&
                        msg.analysis.customColumns && (
                          <div className="border border-slate-200 rounded-lg overflow-x-auto">
                            <table className="w-full text-left border-collapse text-[11px]">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                                  {msg.analysis.customColumns.slice(0, 6).map((col) => (
                                    <th key={col} className="py-1.5 px-2 font-bold whitespace-nowrap">
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {msg.analysis.customRows.slice(0, 5).map((row, idx) => (
                                  <tr key={idx}>
                                    {msg.analysis!.customColumns!.slice(0, 6).map((col) => (
                                      <td
                                        key={col}
                                        className="py-1.5 px-2 text-slate-800 whitespace-nowrap"
                                      >
                                        {row[col] || '—'}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {msg.committed ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {msg.undone
                                ? lang === 'tr'
                                  ? 'Geri Alındı'
                                  : 'Reverted'
                                : msg.autoApplied
                                ? lang === 'tr'
                                  ? 'Otomatik Uygulandı'
                                  : 'Auto-Applied'
                                : lang === 'tr'
                                ? 'Uygulandı'
                                : 'Applied'}
                            </span>
                            {msg.undoSnapshot && !msg.undone && onRestoreSnapshot && (
                              <button
                                type="button"
                                onClick={() => handleUndoCard(msg.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold"
                              >
                                <Undo2 className="w-3 h-3" />
                                {lang === 'tr' ? 'Geri Al' : 'Undo'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onNavigate(getModuleRoute(msg))}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B2147] text-white text-[11px] font-bold"
                            >
                              {msg.createdCustomId
                                ? lang === 'tr'
                                  ? 'Yeni Kategoriye Git'
                                  : 'Open Category'
                                : lang === 'tr'
                                ? 'İlgili Modüle Git'
                                : 'Open Module'}
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={msg.committing}
                            onClick={() => handleCommitCard(msg.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {msg.committing
                              ? lang === 'tr'
                                ? 'Kaydediliyor...'
                                : 'Saving...'
                              : lang === 'tr'
                              ? 'Onayla ve Uygula'
                              : 'Confirm & Apply'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-7 h-7 rounded-lg bg-[#A81B33] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Sticky Composer */}
          <div className="p-3 border-t border-slate-200 bg-slate-50 space-y-2">
            {attachedFile && (
              <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold">
                <span className="truncate">Ekli dosya: {attachedFile.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="text-emerald-700 hover:text-emerald-900"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 shrink-0"
                title={lang === 'tr' ? 'Dosya Ekle' : 'Attach File'}
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleAnalyze();
                  }
                }}
                placeholder={
                  lang === 'tr'
                    ? 'Örn: "Aktif Seferler adını Kasım Ayı Seferleri yap" veya "Kasım Ayı Seferleri adında yeni kategori oluştur" veya doğrudan veri yazın...'
                    : 'Rename categories, create new custom categories, or paste/upload records...'
                }
                className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#0B2147] resize-none"
              />
              <button
                type="button"
                disabled={analyzing || (!inputText.trim() && !attachedFile)}
                onClick={handleAnalyze}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B2147] hover:bg-[#13346B] disabled:opacity-50 text-white text-xs font-bold shrink-0 shadow-sm transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{analyzing ? '...' : lang === 'tr' ? 'Analiz Et' : 'Analyze'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Gemini AI API Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={lang === 'tr' ? 'Google AI Studio · Gemini API Ayarları' : 'Gemini AI API Settings'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const cleanKey = cfgForm.geminiApiKey.trim();
            await onSaveAiConfig({
              ...cfgForm,
              geminiApiKey: cleanKey,
              model: 'gemini-3.5-flash-lite',
              enabled: cleanKey ? cfgForm.enabled : false,
            });
            setSettingsOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <p className="text-slate-600 leading-relaxed">
            {lang === 'tr'
              ? 'Google AI Studio hesabınızdan aldığınız Gemini API anahtarını buraya girerek tüm Türkçe komutları ve karmaşık Excel tablolarını doğrudan Gemini yapay zekâsına yorumlatabilirsiniz.'
              : 'Connect your Google AI Studio Gemini API key to interpret complex Turkish prompts and spreadsheets with Gemini.'}{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-[#0B2147] font-bold underline"
            >
              aistudio.google.com/apikey
            </a>
          </p>

          <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={cfgForm.enabled}
              onChange={(e) => setCfgForm({ ...cfgForm, enabled: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>{lang === 'tr' ? 'Gemini AI Motorunu Etkinleştir' : 'Enable Gemini AI Engine'}</span>
          </label>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Model</label>
            <div className="w-full border border-slate-200 rounded-lg px-3 py-2 font-semibold bg-slate-50 text-[#0B2147] flex items-center justify-between">
              <span>gemini-3.5-flash-lite</span>
              <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                {lang === 'tr' ? 'Sabit · Hızlı & Güncel' : 'Locked · Fast'}
              </span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Gemini API Key</label>
            <input
              type="password"
              value={cfgForm.geminiApiKey}
              onChange={(e) => {
                const nextKey = e.target.value;
                setCfgForm({
                  ...cfgForm,
                  geminiApiKey: nextKey,
                  model: 'gemini-3.5-flash-lite',
                  enabled: nextKey.trim() ? true : false,
                });
              }}
              placeholder="AIza..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono"
            />
          </div>

          {testResult && (
            <div
              className={`p-2.5 rounded-lg border font-semibold ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {testResult.msg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={testingApi}
              onClick={async () => {
                setTestingApi(true);
                const res = await testGeminiConnection(cfgForm.geminiApiKey, 'gemini-3.5-flash-lite');
                if (res.ok) {
                  setCfgForm((prev) => ({
                    ...prev,
                    enabled: true,
                    model: 'gemini-3.5-flash-lite',
                  }));
                }
                setTestResult({
                  ok: res.ok,
                  msg: lang === 'tr' ? res.messageTr : res.messageEn,
                });
                setTestingApi(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2147] font-bold"
            >
              <Wifi className="w-3.5 h-3.5" />
              {testingApi
                ? lang === 'tr'
                  ? 'Test Ediliyor...'
                  : 'Testing...'
                : lang === 'tr'
                ? 'Bağlantıyı Test Et'
                : 'Test Connection'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
              >
                {lang === 'tr' ? 'İptal' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white font-bold"
              >
                {lang === 'tr' ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
