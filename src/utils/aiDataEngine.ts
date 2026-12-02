import {
  AiConfig,
  ComplianceItem,
  ComplianceType,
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

export interface DataAnalysisResult {
  target: ImportEntityType;
  confidence: 'high' | 'medium';
  mode: 'append' | 'replace';
  engine: 'local-tr' | 'gemini-ai';
  summaryTr: string;
  summaryEn: string;
  items: Record<string, unknown>[];
  appliedRules: string[];
  skippedRows: number;
}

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

  // Strong disambiguation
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

  // Status overrides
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

  // Payment category / direction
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

  // Compliance type
  if (s.includes('kasko')) rules.complianceType = 'kasko';
  else if (s.includes('trafik')) rules.complianceType = 'trafik';
  else if (s.includes('cmr')) rules.complianceType = 'cmr';
  else if (s.includes('egzoz')) rules.complianceType = 'egzoz';
  else if (s.includes('tuvturk') || s.includes('muayene')) rules.complianceType = 'tuvturk';

  // Tax category
  if (s.includes('sgk') || s.includes('ssk')) rules.taxCategory = 'sgk';
  else if (s.includes('muhtasar')) rules.taxCategory = 'muhtasar';
  else if (s.includes('mtv')) rules.taxCategory = 'mtv';
  else if (s.includes('gecici')) rules.taxCategory = 'gecici';
  else if (s.includes('kdv')) rules.taxCategory = 'kdv';

  // Part category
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
  const m = line.match(/(?:₺\s*)?([\d.,]+)\s*(?:TL|TRY|₺|bin\s*TL)?/i);
  // Prefer explicit currency matches first
  const explicit = line.match(/(?:₺\s*([\d.,]+)|([\d.,]+)\s*(?:TL|TRY|₺|bin\s*TL))/i);
  if (explicit) {
    const numStr = explicit[1] || explicit[2];
    let val = parseTrNumber(numStr);
    if (/bin\s*TL/i.test(explicit[0])) val *= 1000;
    return val;
  }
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

      // Driver name: look for "X ile" or capitalized 2-word name after plate
      let driverName = '';
      const ileMatch = line.match(/(?:plakalı\s+araç|araç|tır)?\s*([A-ZÇĞİÖŞÜ][a-zçğıöşü]+\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+)\s+ile/i);
      if (ileMatch) driverName = ileMatch[1].trim();

      // Cargo: text between weightTons and "taşıyor" / "yükü"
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

async function readGenericFileHeaders(file: File): Promise<string[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json')) {
    const txt = await file.text();
    const parsed = JSON.parse(txt);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return arr[0] && typeof arr[0] === 'object' ? Object.keys(arr[0]) : [];
  }
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const first = wb.SheetNames[0];
  if (!first) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[first], {
    defval: '',
    raw: false,
  });
  return rows[0] ? Object.keys(rows[0]) : [];
}

async function analyzeWithGemini(
  message: string,
  sampleRows: unknown[],
  aiConfig: AiConfig
): Promise<{
  target: ImportEntityType;
  mode: 'append' | 'replace';
  summaryTr: string;
  items: Record<string, unknown>[];
} | null> {
  const model = aiConfig.model.trim() || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(aiConfig.geminiApiKey.trim())}`;

  const systemPrompt = `You are an operations data parser for Ada Sakarya Ağır Vasıta (ASAV).
Analyze the Turkish user instruction and optional sample rows, pick target from:
"shipments" | "vehicles" | "payments" | "personnel" | "compliance" | "taxSgk" | "parts".
Return strictly JSON:
{
  "target": "...",
  "mode": "append" | "replace",
  "summaryTr": "Kısa Türkçe özet",
  "items": [ ...typed objects matching ASAV schema... ]
}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${systemPrompt}\n\nKullanıcı talimatı: ${message}\nÖrnek veri: ${JSON.stringify(
                sampleRows.slice(0, 50)
              )}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  const parsed = JSON.parse(text);
  if (!parsed?.target || !Array.isArray(parsed?.items)) return null;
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
}): Promise<DataAnalysisResult> {
  const { message, file, aiConfig } = params;
  const rules = extractRulesFromTurkishText(message);
  const textTarget = detectEntityFromText(message);

  // Case 1: File attached (.xlsx, .xls, .csv, .txt, .json)
  if (file) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.txt')) {
      const txt = await file.text();
      const combined = `${message ? `${message}\n` : ''}${txt}`;
      const parsed = parseTurkishNaturalText(combined, textTarget || undefined);
      const ruled = applyRulesToItems(parsed.items, parsed.target, rules);
      return {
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

    const headers = await readGenericFileHeaders(file);
    const inferredTarget = textTarget || detectEntityFromHeaders(headers);
    const parsedFile = await parseImportFile(file, inferredTarget, rules.partCategory || 'filter');
    const ruledItems = applyRulesToItems(parsedFile.items, inferredTarget, rules);

    if (aiConfig?.enabled && aiConfig.geminiApiKey.trim()) {
      try {
        const gem = await analyzeWithGemini(message, parsedFile.items, aiConfig);
        if (gem && gem.items.length > 0) {
          return {
            target: gem.target,
            confidence: 'high',
            mode: gem.mode || rules.mode,
            engine: 'gemini-ai',
            summaryTr: gem.summaryTr,
            summaryEn: gem.summaryTr,
            items: gem.items,
            appliedRules: rules.appliedLabelsTr,
            skippedRows: parsedFile.skippedRows,
          };
        }
      } catch {
        // Fallback seamlessly to local-tr
      }
    }

    return {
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

  // Case 2: Pure Turkish chat message (no file)
  if (aiConfig?.enabled && aiConfig.geminiApiKey.trim()) {
    try {
      const gem = await analyzeWithGemini(message, [], aiConfig);
      if (gem && gem.items.length > 0) {
        return {
          target: gem.target,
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
    } catch {
      // Fallback to local Turkish NLP
    }
  }

  const parsedText = parseTurkishNaturalText(message, textTarget || undefined);
  return {
    target: parsedText.target,
    confidence: textTarget ? 'high' : 'medium',
    mode: rules.mode,
    engine: 'local-tr',
    summaryTr:
      parsedText.items.length > 0
        ? `Metniniz analiz edildi: ${parsedText.items.length} kayıt "${TARGET_LABELS_TR[parsedText.target]}" kategorisine yerleştirilmeye hazır.`
        : 'Metinden yerleştirilecek yapılandırılmış kayıt çıkarılamadı. Lütfen plaka, tutar, isim veya dosya ekleyin.',
    summaryEn:
      parsedText.items.length > 0
        ? `Analyzed your message: ${parsedText.items.length} records ready for "${TARGET_LABELS_EN[parsedText.target]}".`
        : 'Could not extract structured records from text. Add plate, amount, name, or attach a file.',
    items: parsedText.items,
    appliedRules: rules.appliedLabelsTr,
    skippedRows: 0,
  };
}
