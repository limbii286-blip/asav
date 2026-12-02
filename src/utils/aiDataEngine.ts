import {
  AiConfig,
  CategoryLabelOverrides,
  ComplianceItem,
  ComplianceType,
  CustomCategory,
  Language,
  PartCategory,
  PaymentCategory,
  PaymentDirection,
  PaymentItem,
  PaymentStatus,
  Personnel,
  PersonnelRole,
  Shipment,
  ShipmentStatus,
  SparePart,
  TaxCategory,
  TaxSgkItem,
  TaxStatus,
  Vehicle,
  VehicleStatus,
} from '../types';
import {
  computeDaysRemaining,
  ImportEntityType,
  normalizeHeader,
  parseImportFile,
  parseTrNumber,
} from './excelImport';

export type DataHubActionType =
  | 'import_standard'
  | 'rename_category'
  | 'rename_and_import'
  | 'create_custom_category'
  | 'append_custom_category';

export interface DataAnalysisResult {
  action: DataHubActionType;
  target: ImportEntityType;
  confidence: 'high' | 'medium';
  mode: 'append' | 'replace';
  engine: 'local-tr' | 'gemini-ai';
  summaryTr: string;
  summaryEn: string;
  items: Record<string, unknown>[];
  appliedRules: string[];
  skippedRows: number;
  renameNavKey?: string;
  renameOldLabel?: string;
  renameNewLabel?: string;
  customCategoryId?: string;
  customCategoryName?: string;
  customColumns?: string[];
  customRows?: Array<Record<string, string>>;
}

export const RENAMABLE_NAV_KEYS: Array<{
  key: string;
  defaultTr: string;
  defaultEn: string;
  targetEntity?: ImportEntityType;
}> = [
  { key: 'transportShipments', defaultTr: 'Aktif Seferler & Yükler', defaultEn: 'Active Shipments & Loads', targetEntity: 'shipments' },
  { key: 'transportFleet', defaultTr: 'Filo & Araç Durumu', defaultEn: 'Fleet & Vehicle Status', targetEntity: 'vehicles' },
  { key: 'transportRoutes', defaultTr: 'Rotalar & Sevkiyat Takvimi', defaultEn: 'Routes & Dispatch Schedule' },
  { key: 'transportTrio', defaultTr: 'Trio Araç Takip', defaultEn: 'Trio GPS Tracking' },
  { key: 'payments', defaultTr: 'Ödemeler', defaultEn: 'Payments & Ledger', targetEntity: 'payments' },
  { key: 'personnel', defaultTr: 'Personel', defaultEn: 'Personnel', targetEntity: 'personnel' },
  { key: 'insurance', defaultTr: 'Sigorta - Muayene', defaultEn: 'Insurance & Inspection', targetEntity: 'compliance' },
  { key: 'taxSgk', defaultTr: 'SSK - Maliye', defaultEn: 'SGK & Tax Office', targetEntity: 'taxSgk' },
  { key: 'partsFilters', defaultTr: 'Filtre Değişim Parçaları', defaultEn: 'Filter Replacement Parts', targetEntity: 'parts' },
  { key: 'partsMechanical', defaultTr: 'Fren, Motor & Yürüyen', defaultEn: 'Brake, Engine & Drivetrain', targetEntity: 'parts' },
  { key: 'partsRequests', defaultTr: 'Stok & Bakım Talepleri', defaultEn: 'Stock & Workshop Requests' },
];

interface ExtractedRules {
  mode: 'append' | 'replace';
  shipmentStatus?: ShipmentStatus;
  vehicleStatus?: VehicleStatus;
  paymentStatus?: PaymentStatus;
  paymentCategory?: PaymentCategory;
  paymentDirection?: PaymentDirection;
  complianceType?: ComplianceType;
  taxCategory?: TaxCategory;
  taxStatus?: TaxStatus;
  partCategory?: PartCategory;
  appliedLabelsTr: string[];
  appliedLabelsEn: string[];
}

export function detectEntityFromText(text: string): ImportEntityType | null {
  const s = normalizeHeader(text);
  if (!s) return null;

  const scores: Record<ImportEntityType, number> = {
    shipments: 0,
    vehicles: 0,
    payments: 0,
    personnel: 0,
    compliance: 0,
    taxSgk: 0,
    parts: 0,
  };

  const add = (k: ImportEntityType, words: string[], weight = 2) => {
    for (const w of words) {
      if (s.includes(w)) scores[k] += weight;
    }
  };

  add('shipments', ['sefer', 'nakliye', 'yuk', 'tasiyor', 'navlun', 'ton', 'varis', 'cikis', 'guzergah', 'shipment', 'freight']);
  add('vehicles', ['arac', 'cekici', 'dorse', 'filo', 'kilometre', 'bakimda', 'garajda', 'vehicle', 'truck', 'fleet'], 2);
  add('payments', ['odeme', 'fatura', 'alacak', 'borc', 'tahsilat', 'akaryakit', 'mazot', 'hgs', 'cari', 'invoice', 'payment']);
  add('personnel', ['personel', 'sofor', 'teknisyen', 'usta', 'src', 'psikoteknik', 'takograf', 'calisan', 'driver', 'staff']);
  add('compliance', ['sigorta', 'kasko', 'muayene', 'tuvturk', 'trafik', 'cmr', 'egzoz', 'police', 'insurance']);
  add('taxSgk', ['ssk', 'sgk', 'maliye', 'vergi', 'kdv', 'muhtasar', 'mtv', 'beyanname', 'prim', 'tax']);
  add('parts', ['parca', 'filtre', 'fren', 'balata', 'disk', 'depo', 'stok', 'raf', 'daf', 'yedek', 'part', 'filter']);

  if (s.includes('tasiyor') || (s.includes('navlun') && s.includes('ton'))) scores.shipments += 3;
  if (s.includes('bakimda') && !s.includes('parca')) scores.vehicles += 3;

  let best: ImportEntityType | null = null;
  let maxScore = 0;
  for (const [k, sc] of Object.entries(scores) as Array<[ImportEntityType, number]>) {
    if (sc > maxScore) {
      maxScore = sc;
      best = k;
    }
  }
  return maxScore > 0 ? best : null;
}

export function detectEntityFromHeaders(headers: string[]): ImportEntityType {
  const joined = headers.map(normalizeHeader).join(' ');
  const scores: Record<ImportEntityType, number> = {
    shipments: 0,
    vehicles: 0,
    payments: 0,
    personnel: 0,
    compliance: 0,
    taxSgk: 0,
    parts: 0,
  };

  const countMatches = (words: string[]) =>
    words.reduce((acc, w) => (joined.includes(w) ? acc + 1 : acc), 0);

  scores.shipments = countMatches(['sefer', 'cikis', 'varis', 'yuk', 'tonaj', 'navlun', 'eta', 'origin', 'destination']);
  scores.vehicles = countMatches(['plaka', 'dorse', 'kilometre', 'odometer', 'sonrakibakim', 'yakit', 'konum', 'trailer']);
  scores.payments = countMatches(['fatura', 'cari', 'vade', 'yon', 'tutar', 'invoice', 'counterparty', 'amount']);
  scores.personnel = countMatches(['adsoyad', 'gorev', 'telefon', 'takograf', 'src', 'psikoteknik', 'fullname']);
  scores.compliance = countMatches(['police', 'tuvturk', 'kasko', 'bitistarihi', 'kalangun', 'kurum', 'expiry']);
  scores.taxSgk = countMatches(['kod', 'donem', 'beyanname', 'sgk', 'kdv', 'muhtasar', 'period']);
  scores.parts = countMatches(['dafkodu', 'sku', 'parca', 'stok', 'minstok', 'raf', 'birimfiyat', 'bin']);

  let best: ImportEntityType = 'vehicles';
  let max = -1;
  for (const [k, sc] of Object.entries(scores) as Array<[ImportEntityType, number]>) {
    if (sc > max) {
      max = sc;
      best = k;
    }
  }
  return best;
}

function cleanNewLabel(raw: string): string {
  return raw
    .replace(/^(?:adını|adini|adını|ismini|başlığını|basligini|kategorisini|kategoriyi)\s+/i, '')
    .replace(/\s+(?:olsun|yap|yapalım|yapalim|olarak\s+değiştir|olarak\s+degistir|değiştir|degistir|diye\s+değiştir)\.?$/i, '')
    .replace(/[,;].*$/, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim();
}

export function detectRenameIntent(
  text: string,
  currentCategoryLabels: CategoryLabelOverrides = {}
): {
  navKey: string;
  oldLabel: string;
  newLabel: string;
  targetEntity?: ImportEntityType;
} | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const normText = normalizeHeader(trimmed);
  if (
    !normText.includes('adin') &&
    !normText.includes('ismin') &&
    !normText.includes('yerine') &&
    !normText.includes('baslig') &&
    !normText.includes('yenidenadlandir') &&
    !normText.includes('olarakdegistir')
  ) {
    return null;
  }

  // Find which existing category is referenced
  let matched: (typeof RENAMABLE_NAV_KEYS)[number] | null = null;
  let matchedOldLabel = '';
  let bestScore = 0;

  for (const item of RENAMABLE_NAV_KEYS) {
    const activeLabel = currentCategoryLabels[item.key] || item.defaultTr;
    const candidates = [activeLabel, item.defaultTr, item.defaultTr.split('&')[0].trim()];
    for (const cand of candidates) {
      const nc = normalizeHeader(cand);
      if (nc.length >= 4 && normText.includes(nc) && nc.length > bestScore) {
        bestScore = nc.length;
        matched = item;
        matchedOldLabel = activeLabel;
      }
    }
  }

  if (!matched) return null;

  // Extract new label after keywords like "adını", "yerine", "kategorisini"
  let extracted = '';
  const patterns = [
    /(?:adını|adini|ismini|başlığını|basligini)\s+(.+?)(?:\s+(?:yap|olsun|olarak\s+değiştir|olarak\s+degistir|değiştir|degistir)|[,;.]|$)/i,
    /yerine\s+(.+?)(?:\s+(?:olsun|yap|kategorisi|göster)|[,;.]|$)/i,
    /(?:kategorisini|bölümünü|sekmesini)\s+(.+?)(?:\s+(?:yap|olsun|olarak\s+değiştir)|[,;.]|$)/i,
  ];
  for (const pat of patterns) {
    const m = trimmed.match(pat);
    if (m && m[1]) {
      extracted = cleanNewLabel(m[1]);
      if (extracted) break;
    }
  }

  if (!extracted) return null;

  return {
    navKey: matched.key,
    oldLabel: matchedOldLabel,
    newLabel: extracted,
    targetEntity: matched.targetEntity,
  };
}

export function detectCreateCustomCategoryIntent(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const patterns = [
    /^(.+?)\s+(?:adında|adinda|isminde|diye)\s+(?:yeni\s+)?(?:bir\s+)?(?:kategori|sekme|alan|tablo)\s+(?:oluştur|olustur|aç|ac|ekle|yap)/i,
    /(?:yeni\s+(?:bir\s+)?kategori(?:\s*[:=-]\s*|\s+oluştur\s*[:=-]?\s*))(.+?)(?:[,;.]|$)/i,
    /^(.+?)\s+(?:kategorisi|kategorisini)\s+(?:oluştur|olustur|aç|ac|ekle)/i,
  ];

  for (const pat of patterns) {
    const m = trimmed.match(pat);
    if (m && m[1]) {
      const name = m[1]
        .replace(/^(?:ve|ile|bunu|bu\s+dosyayı|bu\s+veriyi)\s+/i, '')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .trim();
      if (name.length >= 2) return name;
    }
  }
  return null;
}

export function detectExistingCustomCategory(
  text: string,
  customCategories: CustomCategory[] = []
): CustomCategory | null {
  const norm = normalizeHeader(text);
  if (!norm || customCategories.length === 0) return null;
  for (const cat of customCategories) {
    const nc = normalizeHeader(cat.name);
    if (nc.length >= 3 && norm.includes(nc)) {
      return cat;
    }
  }
  return null;
}

export async function readRawTableFromFile(
  file: File
): Promise<{ columns: string[]; rows: Array<Record<string, string>> }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json')) {
    const txt = await file.text();
    const parsed = JSON.parse(txt);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const cols = Array.from(
      new Set(
        arr.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : []))
      )
    );
    const rows = arr
      .filter((r) => r && typeof r === 'object')
      .map((r) => {
        const rec: Record<string, string> = {};
        cols.forEach((c) => {
          rec[c] = String((r as Record<string, unknown>)[c] ?? '').trim();
        });
        return rec;
      });
    return { columns: cols, rows };
  }

  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  const first = wb.SheetNames[0];
  if (!first) return { columns: [], rows: [] };
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[first], {
    defval: '',
    raw: false,
  });
  const cols = rawRows.length > 0 ? Object.keys(rawRows[0]).filter((c) => c.trim() !== '') : [];
  const rows = rawRows
    .map((r) => {
      const rec: Record<string, string> = {};
      cols.forEach((c) => {
        rec[c] = String(r[c] ?? '').trim();
      });
      return rec;
    })
    .filter((r) => Object.values(r).some((v) => v !== ''));
  return { columns: cols, rows };
}

export function extractRulesFromTurkishText(text: string): ExtractedRules {
  const s = normalizeHeader(text);
  const rules: ExtractedRules = {
    mode: 'append',
    appliedLabelsTr: [],
    appliedLabelsEn: [],
  };

  if (
    s.includes('degistir') ||
    s.includes('eskilerisil') ||
    s.includes('sifirla') ||
    s.includes('uzerineyaz') ||
    s.includes('replace')
  ) {
    rules.mode = 'replace';
    rules.appliedLabelsTr.push('Mod: Mevcut Listeyi Değiştir');
    rules.appliedLabelsEn.push('Mode: Replace Existing');
  } else {
    rules.appliedLabelsTr.push('Mod: Mevcut Listeye Ekle');
    rules.appliedLabelsEn.push('Mode: Append');
  }

  if (s.includes('bakimda')) {
    rules.vehicleStatus = 'maintenance';
    rules.appliedLabelsTr.push('Durum: Bakımda');
    rules.appliedLabelsEn.push('Status: Maintenance');
  } else if (s.includes('garajda') || s.includes('musait')) {
    rules.vehicleStatus = 'idle';
    rules.appliedLabelsTr.push('Durum: Garajda');
    rules.appliedLabelsEn.push('Status: Idle');
  } else if (s.includes('yukleniyor')) {
    rules.shipmentStatus = 'loading';
    rules.vehicleStatus = 'loading';
    rules.appliedLabelsTr.push('Durum: Yükleniyor');
    rules.appliedLabelsEn.push('Status: Loading');
  } else if (s.includes('seferde') || s.includes('yolda')) {
    rules.shipmentStatus = 'in_transit';
    rules.vehicleStatus = 'on_road';
    rules.appliedLabelsTr.push('Durum: Yolda / Seferde');
    rules.appliedLabelsEn.push('Status: In Transit / On Road');
  } else if (s.includes('gumruk')) {
    rules.shipmentStatus = 'customs';
    rules.appliedLabelsTr.push('Durum: Gümrükte');
    rules.appliedLabelsEn.push('Status: At Customs');
  } else if (s.includes('teslim')) {
    rules.shipmentStatus = 'delivered';
    rules.appliedLabelsTr.push('Durum: Teslim Edildi');
    rules.appliedLabelsEn.push('Status: Delivered');
  } else if (s.includes('gecik')) {
    rules.shipmentStatus = 'delayed';
    rules.paymentStatus = 'overdue';
    rules.taxStatus = 'overdue';
    rules.appliedLabelsTr.push('Durum: Gecikmeli');
    rules.appliedLabelsEn.push('Status: Delayed / Overdue');
  }

  if (s.includes('odendi') || s.includes('tahsil')) {
    rules.paymentStatus = 'paid';
    rules.taxStatus = 'paid';
    rules.appliedLabelsTr.push('Durum: Ödendi');
    rules.appliedLabelsEn.push('Status: Paid');
  } else if (s.includes('onaylandi')) {
    rules.taxStatus = 'approved';
    rules.appliedLabelsTr.push('Durum: Onaylandı');
    rules.appliedLabelsEn.push('Status: Approved');
  }

  if (s.includes('akaryakit') || s.includes('mazot')) {
    rules.paymentCategory = 'fuel';
    rules.paymentDirection = 'payable';
    rules.appliedLabelsTr.push('Kategori: Akaryakıt');
    rules.appliedLabelsEn.push('Category: Fuel');
  } else if (s.includes('hgs') || s.includes('ogs') || s.includes('otoyol')) {
    rules.paymentCategory = 'toll_hgs';
    rules.paymentDirection = 'payable';
    rules.appliedLabelsTr.push('Kategori: HGS / Otoyol');
    rules.appliedLabelsEn.push('Category: Tolls');
  } else if (s.includes('navlunalacagi') || (s.includes('navlun') && s.includes('alacak'))) {
    rules.paymentCategory = 'freight_income';
    rules.paymentDirection = 'receivable';
    rules.appliedLabelsTr.push('Yön: Alacak (+)');
    rules.appliedLabelsEn.push('Direction: Receivable (+)');
  } else if (s.includes('gider') || s.includes('odeme')) {
    rules.paymentDirection = 'payable';
  } else if (s.includes('alacak') || s.includes('gelir')) {
    rules.paymentDirection = 'receivable';
  }

  if (s.includes('kasko')) rules.complianceType = 'kasko';
  else if (s.includes('trafik')) rules.complianceType = 'trafik';
  else if (s.includes('cmr')) rules.complianceType = 'cmr';
  else if (s.includes('egzoz')) rules.complianceType = 'egzoz';
  else if (s.includes('tuvturk') || s.includes('muayene')) rules.complianceType = 'tuvturk';

  if (s.includes('sgk') || s.includes('ssk')) rules.taxCategory = 'sgk';
  else if (s.includes('muhtasar')) rules.taxCategory = 'muhtasar';
  else if (s.includes('mtv')) rules.taxCategory = 'mtv';
  else if (s.includes('gecici')) rules.taxCategory = 'gecici';
  else if (s.includes('kdv')) rules.taxCategory = 'kdv';

  if (s.includes('fren') || s.includes('balata') || s.includes('disk')) rules.partCategory = 'brake';
  else if (s.includes('motor')) rules.partCategory = 'engine';
  else if (s.includes('sanziman') || s.includes('aks')) rules.partCategory = 'drivetrain';
  else if (s.includes('filtre')) rules.partCategory = 'filter';

  return rules;
}

function extractPlate(line: string): string {
  const m = line.match(/\b(\d{2}\s*[A-ZÇĞİÖŞÜ]{1,3}\s*\d{2,4})\b/i);
  return m ? m[1].replace(/\s+/g, ' ').toUpperCase().trim() : '';
}

function extractAmount(line: string): number {
  const explicit = line.match(/(?:₺\s*([\d.,]+)|([\d.,]+)\s*(?:TL|TRY|₺|bin\s*TL))/i);
  if (explicit) {
    const numStr = explicit[1] || explicit[2];
    let val = parseTrNumber(numStr);
    if (/bin\s*TL/i.test(explicit[0])) val *= 1000;
    return val;
  }
  const m = line.match(/(?:₺\s*)?([\d.,]+)/);
  if (m) return parseTrNumber(m[1]);
  return 0;
}

function extractDate(line: string): string {
  const tr = line.match(/\b(\d{1,2}\.\d{1,2}\.\d{4})\b/);
  if (tr) return tr[1];
  const iso = line.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) {
    const [y, m, d] = iso[1].split('-');
    return `${d}.${m}.${y}`;
  }
  return '';
}

function extractRoute(line: string): { origin: string; destination: string } {
  const suffixRoute = line.match(
    /([A-ZÇĞİÖŞÜa-zçğıöşü\s]+?)['’]?(?:dan|den|tan|ten)\s+([A-ZÇĞİÖŞÜa-zçğıöşü\s]+?)['’]?(?:ya|ye|a|e)\b/i
  );
  if (suffixRoute) {
    const cleanCity = (s: string) =>
      s
        .replace(/.*?\b(?:ile|veya|ve)\s+/i, '')
        .trim()
        .replace(/^[,.\s]+|[,.\s]+$/g, '');
    return {
      origin: cleanCity(suffixRoute[1]),
      destination: cleanCity(suffixRoute[2]),
    };
  }
  const arrowRoute = line.match(/([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s*(?:->|→|-)\s*([A-ZÇĞİÖŞÜa-zçğıöşü]+)/);
  if (arrowRoute) {
    return { origin: arrowRoute[1].trim(), destination: arrowRoute[2].trim() };
  }
  return { origin: '', destination: '' };
}

export function parseTurkishNaturalText(
  text: string,
  forcedTarget?: ImportEntityType
): { target: ImportEntityType; items: Record<string, unknown>[]; rules: ExtractedRules } {
  const rules = extractRulesFromTurkishText(text);
  const target = forcedTarget || detectEntityFromText(text) || 'shipments';
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: Record<string, unknown>[] = [];
  const ts = Date.now();
  const year = new Date().getFullYear();

  lines.forEach((line, idx) => {
    const plate = extractPlate(line);
    const amount = extractAmount(line);
    const dateStr = extractDate(line);

    if (target === 'shipments') {
      const { origin, destination } = extractRoute(line);
      const weightMatch = line.match(/([\d.,]+)\s*(?:ton|t)\b/i);
      const weightTons = weightMatch ? parseTrNumber(weightMatch[1]) : 0;

      let driverName = '';
      const ileMatch = line.match(/(?:plakalı\s+araç|araç|tır)?\s*([A-ZÇĞİÖŞÜ][a-zçğıöşü]+\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+)\s+ile/i);
      if (ileMatch) driverName = ileMatch[1].trim();

      let cargo = '';
      const cargoMatch = line.match(/(?:ton|t)\s+([^,]+?)(?:\s+taşıyor|\s+yüklü|,|$)/i);
      if (cargoMatch) cargo = cargoMatch[1].trim();

      if (!plate && !origin && !destination && !amount) return;

      const item: Shipment = {
        id: `YK-${year}-${String(idx + 1).padStart(4, '0')}`,
        plate: plate || '54',
        tractorModel: '',
        driverName,
        origin,
        destination,
        cargo,
        weightTons,
        progressPct: rules.shipmentStatus === 'delivered' ? 100 : 10,
        eta: dateStr,
        departureTime: new Date().toLocaleDateString('tr-TR'),
        status: rules.shipmentStatus || 'in_transit',
        distanceKm: 0,
        freightAmountTry: amount,
        notes: line,
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (target === 'vehicles') {
      if (!plate) return;
      const modelMatch = line.match(/\b(DAF\s+[A-Z0-9+]+(?:\s+\d+)?(?:\s+[A-Z]+)?)/i);
      const kmMatch = line.match(/([\d.]+)\s*km\b/i);
      const item: Vehicle = {
        id: `V-${ts}-${idx}`,
        plate,
        trailerPlate: '',
        model: modelMatch ? modelMatch[1].toUpperCase() : '',
        year,
        status: rules.vehicleStatus || 'idle',
        driverName: '',
        odometerKm: kmMatch ? parseTrNumber(kmMatch[1]) : 0,
        nextServiceKm: 0,
        fuelAvgL100: 0,
        currentLocation: '',
        assignedRoute: '',
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (target === 'payments') {
      const invMatch = line.match(/\b([A-Z]{2,5}-\d{4}-\d+)\b/i);
      const counterparty = line
        .replace(invMatch?.[0] || '', '')
        .replace(/₺\s*[\d.,]+|[\d.,]+\s*(?:TL|TRY|₺|bin\s*TL)/gi, '')
        .replace(/\b\d{1,2}\.\d{1,2}\.\d{4}\b/g, '')
        .replace(/\b(ödendi|bekliyor|gecikmiş|alacak|ödeme|fatura|faturası|gider|gelir)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!amount && !counterparty && !invMatch) return;
      const cat = rules.paymentCategory || 'freight_income';
      const dir = rules.paymentDirection || (cat === 'freight_income' ? 'receivable' : 'payable');
      const item: PaymentItem = {
        id: `PAY-${ts}-${idx}`,
        invoiceNo: invMatch ? invMatch[1].toUpperCase() : `FT-${year}-${idx + 1}`,
        counterparty: counterparty || line.slice(0, 60),
        category: cat,
        direction: dir,
        dueDate: dateStr || new Date().toLocaleDateString('tr-TR'),
        amountTry: amount,
        status: rules.paymentStatus || 'pending',
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (target === 'personnel') {
      const phoneMatch = line.match(/((?:\+?90\s*)?0?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2})/);
      const phone = phoneMatch ? phoneMatch[1].trim() : '';
      const nameClean = line
        .replace(phoneMatch?.[0] || '', '')
        .replace(plate, '')
        .replace(/\b(şoför|teknisyen|usta|operasyon|personel|ekle)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!nameClean) return;
      const role: PersonnelRole = /teknisyen|usta/i.test(line)
        ? 'mechanic'
        : /operasyon|sevkiyat/i.test(line)
        ? 'operations'
        : 'driver';
      const item: Personnel = {
        id: `P-${ts}-${idx}`,
        name: nameClean,
        role,
        phone,
        assignedPlate: plate,
        status: 'available',
        srcExpiry: '',
        psikoteknikExpiry: '',
        weeklyDriveHours: 0,
        maxDriveHours: 56,
        rating: 5.0,
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (target === 'compliance') {
      if (!plate && !amount) return;
      const item: ComplianceItem = {
        id: `CMP-${ts}-${idx}`,
        plate,
        vehicleModel: '',
        type: rules.complianceType || 'tuvturk',
        provider: '',
        policyNo: '',
        expiryDate: dateStr,
        daysRemaining: dateStr ? computeDaysRemaining(dateStr) : 0,
        annualCostTry: amount,
        renewalScheduled: false,
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (target === 'taxSgk') {
      const item: TaxSgkItem = {
        id: `TAX-${ts}-${idx}`,
        code: `${(rules.taxCategory || 'kdv').toUpperCase()}-${idx + 1}`,
        titleTr: line,
        titleEn: line,
        category: rules.taxCategory || 'kdv',
        period: '',
        dueDate: dateStr,
        daysRemaining: dateStr ? computeDaysRemaining(dateStr) : 0,
        amountTry: amount,
        status: rules.taxStatus || 'preparing',
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (target === 'parts') {
      const skuMatch = line.match(/\b(DAF-[A-Z0-9-]+)\b/i);
      const stockMatch = line.match(/(\d+)\s*(?:adet|stok|tane)\b/i);
      const nameClean = line
        .replace(skuMatch?.[0] || '', '')
        .replace(stockMatch?.[0] || '', '')
        .replace(/₺\s*[\d.,]+|[\d.,]+\s*(?:TL|TRY|₺)/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!skuMatch && !nameClean) return;
      const item: SparePart = {
        id: `SP-${ts}-${idx}`,
        sku: skuMatch ? skuMatch[1].toUpperCase() : `DAF-${idx + 1}`,
        nameTr: nameClean || skuMatch?.[1] || '',
        nameEn: nameClean || skuMatch?.[1] || '',
        category: rules.partCategory || 'filter',
        compatibleModels: '',
        stock: stockMatch ? Number(stockMatch[1]) : 1,
        minStock: 2,
        unitPriceTry: amount,
        binLocation: '',
        lastRestocked: new Date().toLocaleDateString('tr-TR'),
      };
      items.push(item as unknown as Record<string, unknown>);
    }
  });

  return { target, items, rules };
}

function applyRulesToItems(
  items: Record<string, unknown>[],
  target: ImportEntityType,
  rules: ExtractedRules
): Record<string, unknown>[] {
  return items.map((item) => {
    const next = { ...item };
    if (target === 'shipments' && rules.shipmentStatus) {
      next.status = rules.shipmentStatus;
      if (rules.shipmentStatus === 'delivered') next.progressPct = 100;
    }
    if (target === 'vehicles' && rules.vehicleStatus) {
      next.status = rules.vehicleStatus;
    }
    if (target === 'payments') {
      if (rules.paymentStatus) next.status = rules.paymentStatus;
      if (rules.paymentCategory) next.category = rules.paymentCategory;
      if (rules.paymentDirection) next.direction = rules.paymentDirection;
    }
    if (target === 'compliance' && rules.complianceType) {
      next.type = rules.complianceType;
    }
    if (target === 'taxSgk') {
      if (rules.taxStatus) next.status = rules.taxStatus;
      if (rules.taxCategory) next.category = rules.taxCategory;
    }
    if (target === 'parts' && rules.partCategory) {
      next.category = rules.partCategory;
    }
    return next;
  });
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function normalizeGeminiModelName(model?: string): string {
  const m = (model || '').trim();
  if (!m || m === 'gemini-2.5-flash' || m === 'gemini-2.5-flash-lite' || m === 'gemini-2.5-pro') {
    return DEFAULT_GEMINI_MODEL;
  }
  return m;
}

export async function fetchAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return [];
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const list = (data.models || [])
      .filter(
        (m) =>
          typeof m.name === 'string' &&
          m.name.includes('gemini') &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m) => String(m.name).replace(/^models\//, ''));

    return list.sort((a, b) => {
      const score = (x: string) =>
        (x.includes('3.5') ? 100 : x.includes('3.') ? 80 : 0) +
        (x.includes('flash-lite') ? 30 : x.includes('flash') ? 20 : 10);
      return score(b) - score(a);
    });
  } catch {
    return [];
  }
}

async function pingGeminiModel(
  cleanKey: string,
  modelName: string
): Promise<{ ok: boolean; status: number; detail?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName
  )}:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Merhaba, sadece OK yaz.' }] }],
    }),
  });
  if (res.ok) return { ok: true, status: res.status };
  const errJson = await res.json().catch(() => ({}));
  return {
    ok: false,
    status: res.status,
    detail: errJson?.error?.message || `HTTP ${res.status}`,
  };
}

export async function testGeminiConnection(
  apiKey: string,
  model: string
): Promise<{
  ok: boolean;
  resolvedModel?: string;
  availableModels?: string[];
  messageTr: string;
  messageEn: string;
}> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return {
      ok: false,
      messageTr: 'Lütfen önce Gemini API anahtarınızı girin.',
      messageEn: 'Please enter your Gemini API key first.',
    };
  }
  const requestedModel = normalizeGeminiModelName(model);

  try {
    const [pingRes, availableModels] = await Promise.all([
      pingGeminiModel(cleanKey, requestedModel),
      fetchAvailableGeminiModels(cleanKey),
    ]);

    if (pingRes.ok) {
      return {
        ok: true,
        resolvedModel: requestedModel,
        availableModels,
        messageTr: `Bağlantı başarılı! ${requestedModel} modeli kullanıma hazır.`,
        messageEn: `Connected! Model ${requestedModel} is ready.`,
      };
    }

    if ((pingRes.status === 400 || pingRes.status === 404) && availableModels.length > 0) {
      const candidate =
        availableModels.find((m) => m.includes('flash')) || availableModels[0];
      if (candidate && candidate !== requestedModel) {
        const retryRes = await pingGeminiModel(cleanKey, candidate);
        if (retryRes.ok) {
          return {
            ok: true,
            resolvedModel: candidate,
            availableModels,
            messageTr: `Bağlantı başarılı! Otomatik olarak güncel ${candidate} modeli seçildi.`,
            messageEn: `Connected! Automatically selected ${candidate}.`,
          };
        }
      }
    }

    return {
      ok: false,
      availableModels,
      messageTr: `Bağlantı başarısız (${requestedModel}): ${pingRes.detail || `HTTP ${pingRes.status}`}`,
      messageEn: `Connection failed (${requestedModel}): ${pingRes.detail || `HTTP ${pingRes.status}`}`,
    };
  } catch {
    return {
      ok: false,
      messageTr: 'Gemini API sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.',
      messageEn: 'Could not reach Gemini API.',
    };
  }
}

async function analyzeWithGemini(params: {
  message: string;
  rawTable?: { columns: string[]; rows: Array<Record<string, string>> };
  aiConfig: AiConfig;
  customCategories: CustomCategory[];
  categoryLabels: CategoryLabelOverrides;
}): Promise<{
  action: DataHubActionType;
  target?: ImportEntityType;
  mode?: 'append' | 'replace';
  renameNavKey?: string;
  renameNewLabel?: string;
  customCategoryId?: string;
  customCategoryName?: string;
  customColumns?: string[];
  customRows?: Array<Record<string, string>>;
  items?: Record<string, unknown>[];
  summaryTr: string;
} | null> {
  const { message, rawTable, aiConfig, customCategories, categoryLabels } = params;
  const cleanKey = aiConfig.geminiApiKey.trim();
  let model = normalizeGeminiModelName(aiConfig.model);

  const navSummary = RENAMABLE_NAV_KEYS.map((n) => ({
    key: n.key,
    currentLabel: categoryLabels[n.key] || n.defaultTr,
  }));
  const customSummary = customCategories.map((c) => ({
    id: c.id,
    name: c.name,
    columns: c.columns,
  }));

  const systemPrompt = `You are the smart operations data router for Ada Sakarya Ağır Vasıta (ASAV).
Analyze the Turkish user prompt and optional uploaded table data.
Available standard categories (navKey): ${JSON.stringify(navSummary)}
Existing custom categories: ${JSON.stringify(customSummary)}

Pick ONE action:
1. "import_standard": import rows into standard target ("shipments" | "vehicles" | "payments" | "personnel" | "compliance" | "taxSgk" | "parts")
2. "rename_category": rename an existing standard navKey to renameNewLabel
3. "rename_and_import": rename navKey AND import rows into its targetEntity
4. "create_custom_category": create a brand new custom category (customCategoryName, customColumns, customRows)
5. "append_custom_category": add/replace rows in an existing customCategoryId

Return STRICTLY JSON:
{
  "action": "...",
  "target": "shipments|vehicles|payments|personnel|compliance|taxSgk|parts",
  "mode": "append|replace",
  "renameNavKey": "...",
  "renameNewLabel": "...",
  "customCategoryId": "...",
  "customCategoryName": "...",
  "customColumns": ["..."],
  "customRows": [ { "col": "val" } ],
  "items": [ ...typed objects when action is import_standard or rename_and_import... ],
  "summaryTr": "Kısa ve net Türkçe açıklama"
}`;

  const callModel = async (targetModel: string) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      targetModel
    )}:generateContent?key=${encodeURIComponent(cleanKey)}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${systemPrompt}\n\nKullanıcı talimatı: ${message}\nDosya sütunları: ${JSON.stringify(
                  rawTable?.columns || []
                )}\nÖrnek satırlar (ilk 60): ${JSON.stringify((rawTable?.rows || []).slice(0, 60))}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    });
  };

  let res = await callModel(model);
  if (!res.ok && (res.status === 400 || res.status === 404)) {
    const avail = await fetchAvailableGeminiModels(cleanKey);
    const fallback = avail.find((m) => m.includes('flash')) || avail[0];
    if (fallback && fallback !== model) {
      model = fallback;
      res = await callModel(model);
    }
  }
  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  const parsed = JSON.parse(text);
  if (!parsed?.action) return null;
  return parsed;
}

const TARGET_LABELS_TR: Record<ImportEntityType, string> = {
  shipments: 'Nakliye · Aktif Seferler & Yükler',
  vehicles: 'Nakliye · Filo & Araç Durumu',
  payments: 'Ödemeler & Finans',
  personnel: 'Personel',
  compliance: 'Sigorta - Muayene',
  taxSgk: 'SSK - Maliye',
  parts: 'DAF Parça',
};

const TARGET_LABELS_EN: Record<ImportEntityType, string> = {
  shipments: 'Transport · Active Shipments',
  vehicles: 'Transport · Fleet & Vehicles',
  payments: 'Payments & Ledger',
  personnel: 'Personnel',
  compliance: 'Insurance & Inspection',
  taxSgk: 'SGK & Tax Office',
  parts: 'DAF Spare Parts',
};

export async function analyzeUploadAndChat(params: {
  message: string;
  file?: File | null;
  aiConfig?: AiConfig;
  lang: Language;
  customCategories?: CustomCategory[];
  categoryLabels?: CategoryLabelOverrides;
}): Promise<DataAnalysisResult> {
  const {
    message,
    file,
    aiConfig,
    customCategories = [],
    categoryLabels = {},
  } = params;
  const rules = extractRulesFromTurkishText(message);
  const textTarget = detectEntityFromText(message);
  const renameIntent = detectRenameIntent(message, categoryLabels);
  const createCustomName = detectCreateCustomCategoryIntent(message);
  const existingCustomMatch = detectExistingCustomCategory(message, customCategories);

  // Read raw table if file is attached (non-txt)
  let rawTable: { columns: string[]; rows: Array<Record<string, string>> } | undefined;
  if (file && !file.name.toLowerCase().endsWith('.txt')) {
    rawTable = await readRawTableFromFile(file);
  }

  // Optional Gemini AI path
  if (aiConfig?.enabled && aiConfig.geminiApiKey.trim()) {
    try {
      const gem = await analyzeWithGemini({
        message,
        rawTable,
        aiConfig,
        customCategories,
        categoryLabels,
      });
      if (gem) {
        const finalAction = gem.action;
        const target = gem.target || 'shipments';
        if (finalAction === 'create_custom_category' && gem.customCategoryName) {
          const cols = rawTable?.columns.length ? rawTable.columns : gem.customColumns || [];
          const rows = rawTable?.rows.length ? rawTable.rows : gem.customRows || [];
          return {
            action: 'create_custom_category',
            target,
            confidence: 'high',
            mode: 'replace',
            engine: 'gemini-ai',
            summaryTr: gem.summaryTr,
            summaryEn: gem.summaryTr,
            items: [],
            appliedRules: [`Özel Kategori: ${gem.customCategoryName}`],
            skippedRows: 0,
            customCategoryName: gem.customCategoryName,
            customColumns: cols,
            customRows: rows,
          };
        }
        if (finalAction === 'append_custom_category' && gem.customCategoryId) {
          const cols = rawTable?.columns.length ? rawTable.columns : gem.customColumns || [];
          const rows = rawTable?.rows.length ? rawTable.rows : gem.customRows || [];
          return {
            action: 'append_custom_category',
            target,
            confidence: 'high',
            mode: gem.mode || rules.mode,
            engine: 'gemini-ai',
            summaryTr: gem.summaryTr,
            summaryEn: gem.summaryTr,
            items: [],
            appliedRules: rules.appliedLabelsTr,
            skippedRows: 0,
            customCategoryId: gem.customCategoryId,
            customColumns: cols,
            customRows: rows,
          };
        }
        if (finalAction === 'rename_category' && gem.renameNavKey && gem.renameNewLabel) {
          const found = RENAMABLE_NAV_KEYS.find((k) => k.key === gem.renameNavKey);
          return {
            action: 'rename_category',
            target: found?.targetEntity || target,
            confidence: 'high',
            mode: 'append',
            engine: 'gemini-ai',
            summaryTr: gem.summaryTr,
            summaryEn: gem.summaryTr,
            items: [],
            appliedRules: [`Yeni Ad: ${gem.renameNewLabel}`],
            skippedRows: 0,
            renameNavKey: gem.renameNavKey,
            renameOldLabel: categoryLabels[gem.renameNavKey] || found?.defaultTr || gem.renameNavKey,
            renameNewLabel: gem.renameNewLabel,
          };
        }
        if (finalAction === 'rename_and_import' && gem.renameNavKey && gem.renameNewLabel) {
          const found = RENAMABLE_NAV_KEYS.find((k) => k.key === gem.renameNavKey);
          return {
            action: 'rename_and_import',
            target: found?.targetEntity || target,
            confidence: 'high',
            mode: gem.mode || rules.mode,
            engine: 'gemini-ai',
            summaryTr: gem.summaryTr,
            summaryEn: gem.summaryTr,
            items: gem.items || [],
            appliedRules: [`Yeni Ad: ${gem.renameNewLabel}`, ...rules.appliedLabelsTr],
            skippedRows: 0,
            renameNavKey: gem.renameNavKey,
            renameOldLabel: categoryLabels[gem.renameNavKey] || found?.defaultTr || gem.renameNavKey,
            renameNewLabel: gem.renameNewLabel,
          };
        }
        if (Array.isArray(gem.items) && gem.items.length > 0) {
          return {
            action: 'import_standard',
            target,
            confidence: 'high',
            mode: gem.mode || rules.mode,
            engine: 'gemini-ai',
            summaryTr: gem.summaryTr,
            summaryEn: gem.summaryTr,
            items: gem.items,
            appliedRules: rules.appliedLabelsTr,
            skippedRows: 0,
          };
        }
      }
    } catch {
      // Seamless fallback to local Turkish Smart Engine
    }
  }

  // Local Turkish Smart Engine
  // 1. Create custom category intent
  if (createCustomName) {
    const cols = rawTable?.columns.length ? rawTable.columns : ['Açıklama', 'Tarih', 'Tutar'];
    const rows = rawTable?.rows.length
      ? rawTable.rows
      : message
          .split(/\r?\n/)
          .filter((l) => l.trim() && !detectCreateCustomCategoryIntent(l))
          .map((l) => ({ Açıklama: l.trim(), Tarih: extractDate(l), Tutar: String(extractAmount(l) || '') }));
    return {
      action: 'create_custom_category',
      target: 'shipments',
      confidence: 'high',
      mode: 'replace',
      engine: 'local-tr',
      summaryTr: `"${createCustomName}" adında yeni özel kategori (${cols.length} sütun, ${rows.length} satır) oluşturulmaya hazır.`,
      summaryEn: `Ready to create custom category "${createCustomName}" (${cols.length} columns, ${rows.length} rows).`,
      items: [],
      appliedRules: [`Yeni Özel Kategori: ${createCustomName}`],
      skippedRows: 0,
      customCategoryName: createCustomName,
      customColumns: cols,
      customRows: rows,
    };
  }

  // 2. Append to existing custom category
  if (existingCustomMatch && rawTable && rawTable.rows.length > 0) {
    return {
      action: 'append_custom_category',
      target: 'shipments',
      confidence: 'high',
      mode: rules.mode,
      engine: 'local-tr',
      summaryTr: `${rawTable.rows.length} kayıt "${existingCustomMatch.name}" özel kategorisine aktarılacak.`,
      summaryEn: `${rawTable.rows.length} records ready for custom category "${existingCustomMatch.name}".`,
      items: [],
      appliedRules: [`Özel Kategori: ${existingCustomMatch.name}`, ...rules.appliedLabelsTr],
      skippedRows: 0,
      customCategoryId: existingCustomMatch.id,
      customCategoryName: existingCustomMatch.name,
      customColumns: rawTable.columns,
      customRows: rawTable.rows,
    };
  }

  // 3. Rename category (with or without attached file)
  if (renameIntent) {
    if (file && renameIntent.targetEntity) {
      const parsedFile = await parseImportFile(
        file,
        renameIntent.targetEntity,
        rules.partCategory || 'filter'
      );
      const ruledItems = applyRulesToItems(parsedFile.items, renameIntent.targetEntity, rules);
      return {
        action: 'rename_and_import',
        target: renameIntent.targetEntity,
        confidence: 'high',
        mode: rules.mode,
        engine: 'local-tr',
        summaryTr: `"${renameIntent.oldLabel}" kategorisi "${renameIntent.newLabel}" olarak yeniden adlandırılacak ve ${ruledItems.length} kayıt aktarılacak.`,
        summaryEn: `Rename "${renameIntent.oldLabel}" to "${renameIntent.newLabel}" and import ${ruledItems.length} records.`,
        items: ruledItems,
        appliedRules: [`Yeni Ad: ${renameIntent.newLabel}`, ...rules.appliedLabelsTr],
        skippedRows: parsedFile.skippedRows,
        renameNavKey: renameIntent.navKey,
        renameOldLabel: renameIntent.oldLabel,
        renameNewLabel: renameIntent.newLabel,
      };
    }

    return {
      action: 'rename_category',
      target: renameIntent.targetEntity || 'shipments',
      confidence: 'high',
      mode: 'append',
      engine: 'local-tr',
      summaryTr: `"${renameIntent.oldLabel}" kategorisinin adı "${renameIntent.newLabel}" olarak değiştirilecek.`,
      summaryEn: `Rename "${renameIntent.oldLabel}" to "${renameIntent.newLabel}".`,
      items: [],
      appliedRules: [`${renameIntent.oldLabel} → ${renameIntent.newLabel}`],
      skippedRows: 0,
      renameNavKey: renameIntent.navKey,
      renameOldLabel: renameIntent.oldLabel,
      renameNewLabel: renameIntent.newLabel,
    };
  }

  // 4. Standard File attached (.xlsx, .xls, .csv, .txt, .json)
  if (file) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.txt')) {
      const txt = await file.text();
      const combined = `${message ? `${message}\n` : ''}${txt}`;
      const parsed = parseTurkishNaturalText(combined, textTarget || undefined);
      const ruled = applyRulesToItems(parsed.items, parsed.target, rules);
      return {
        action: 'import_standard',
        target: parsed.target,
        confidence: 'medium',
        mode: rules.mode,
        engine: 'local-tr',
        summaryTr: `${file.name} dosyasından ${ruled.length} kayıt "${TARGET_LABELS_TR[parsed.target]}" kategorisi için hazırlandı.`,
        summaryEn: `Prepared ${ruled.length} records from ${file.name} for "${TARGET_LABELS_EN[parsed.target]}".`,
        items: ruled,
        appliedRules: rules.appliedLabelsTr,
        skippedRows: 0,
      };
    }

    const headers = rawTable?.columns || [];
    const inferredTarget = textTarget || detectEntityFromHeaders(headers);
    const parsedFile = await parseImportFile(file, inferredTarget, rules.partCategory || 'filter');
    const ruledItems = applyRulesToItems(parsedFile.items, inferredTarget, rules);

    return {
      action: 'import_standard',
      target: inferredTarget,
      confidence: textTarget ? 'high' : 'medium',
      mode: rules.mode,
      engine: 'local-tr',
      summaryTr: `${file.name} analiz edildi: ${ruledItems.length} kayıt "${TARGET_LABELS_TR[inferredTarget]}" kategorisine yerleştirilmeye hazır.`,
      summaryEn: `Analyzed ${file.name}: ${ruledItems.length} records ready for "${TARGET_LABELS_EN[inferredTarget]}".`,
      items: ruledItems,
      appliedRules: rules.appliedLabelsTr,
      skippedRows: parsedFile.skippedRows,
    };
  }

  // 5. Pure Turkish chat message
  const parsedText = parseTurkishNaturalText(message, textTarget || undefined);
  return {
    action: 'import_standard',
    target: parsedText.target,
    confidence: textTarget ? 'high' : 'medium',
    mode: rules.mode,
    engine: 'local-tr',
    summaryTr:
      parsedText.items.length > 0
        ? `Metniniz analiz edildi: ${parsedText.items.length} kayıt "${TARGET_LABELS_TR[parsedText.target]}" kategorisine yerleştirilmeye hazır.`
        : 'Metinden yerleştirilecek yapılandırılmış kayıt veya kategori işlemi çıkarılamadı. Örnek: "Aktif Seferler adını Kasım Ayı Seferleri yap" veya plaka/tutar/dosya ekleyin.',
    summaryEn:
      parsedText.items.length > 0
        ? `Analyzed your message: ${parsedText.items.length} records ready for "${TARGET_LABELS_EN[parsedText.target]}".`
        : 'Could not extract structured records or category actions. Try attaching a file or specifying plate/amount/category rename.',
    items: parsedText.items,
    appliedRules: rules.appliedLabelsTr,
    skippedRows: 0,
  };
}
