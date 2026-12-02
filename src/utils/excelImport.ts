import { exportSheetToExcel, extractSmartSheetRows, loadStyledXlsx } from './excel';
import {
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
  PersonnelStatus,
  Shipment,
  ShipmentStatus,
  SparePart,
  TaxCategory,
  TaxSgkItem,
  TaxStatus,
  Vehicle,
  VehicleStatus,
} from '../types';

export type ImportEntityType =
  | 'shipments'
  | 'vehicles'
  | 'payments'
  | 'personnel'
  | 'compliance'
  | 'taxSgk'
  | 'parts';

export interface ImportPreviewResult<T = Record<string, unknown>> {
  items: T[];
  totalRows: number;
  skippedRows: number;
  detectedHeaders: string[];
}

export interface EntityColumnSpec {
  headersTr: string[];
  headersEn: string[];
  previewCols: Array<{ key: string; labelTr: string; labelEn: string }>;
  templateFileName: string;
}

export const ENTITY_COLUMNS: Record<ImportEntityType, EntityColumnSpec> = {
  shipments: {
    headersTr: ['Plaka', 'Şoför', 'Çıkış', 'Varış', 'Yük', 'Tonaj (t)', 'Navlun (₺)', 'Mesafe (km)', 'Durum', 'Tahmini Varış', 'Not'],
    headersEn: ['Plate', 'Driver', 'Origin', 'Destination', 'Cargo', 'Weight (t)', 'Freight (TRY)', 'Distance (km)', 'Status', 'ETA', 'Notes'],
    previewCols: [
      { key: 'plate', labelTr: 'Plaka', labelEn: 'Plate' },
      { key: 'driverName', labelTr: 'Şoför', labelEn: 'Driver' },
      { key: 'origin', labelTr: 'Çıkış', labelEn: 'Origin' },
      { key: 'destination', labelTr: 'Varış', labelEn: 'Destination' },
      { key: 'freightAmountTry', labelTr: 'Navlun (₺)', labelEn: 'Freight' },
    ],
    templateFileName: 'ASAV-Sablon-Seferler.xlsx',
  },
  vehicles: {
    headersTr: ['Plaka', 'Dorse', 'Model', 'Yıl', 'Şoför', 'Durum', 'Kilometre', 'Sonraki Bakım', 'Ort. Yakıt', 'Konum', 'Güzergâh'],
    headersEn: ['Plate', 'Trailer', 'Model', 'Year', 'Driver', 'Status', 'Odometer', 'Next Service', 'Avg Fuel', 'Location', 'Route'],
    previewCols: [
      { key: 'plate', labelTr: 'Plaka', labelEn: 'Plate' },
      { key: 'model', labelTr: 'Model', labelEn: 'Model' },
      { key: 'driverName', labelTr: 'Şoför', labelEn: 'Driver' },
      { key: 'odometerKm', labelTr: 'Kilometre', labelEn: 'Odometer' },
      { key: 'currentLocation', labelTr: 'Konum', labelEn: 'Location' },
    ],
    templateFileName: 'ASAV-Sablon-Filo.xlsx',
  },
  payments: {
    headersTr: ['Fatura No', 'Cari', 'Kategori', 'Yön', 'Vade', 'Tutar (₺)', 'Durum'],
    headersEn: ['Invoice No', 'Counterparty', 'Category', 'Direction', 'Due Date', 'Amount (TRY)', 'Status'],
    previewCols: [
      { key: 'invoiceNo', labelTr: 'Fatura No', labelEn: 'Invoice No' },
      { key: 'counterparty', labelTr: 'Cari', labelEn: 'Counterparty' },
      { key: 'dueDate', labelTr: 'Vade', labelEn: 'Due Date' },
      { key: 'amountTry', labelTr: 'Tutar (₺)', labelEn: 'Amount' },
      { key: 'status', labelTr: 'Durum', labelEn: 'Status' },
    ],
    templateFileName: 'ASAV-Sablon-Odemeler.xlsx',
  },
  personnel: {
    headersTr: ['Ad Soyad', 'Görev', 'Telefon', 'Zimmetli Araç', 'Haftalık Takograf (sa)', 'SRC', 'Psikoteknik', 'Durum'],
    headersEn: ['Full Name', 'Role', 'Phone', 'Assigned Truck', 'Weekly Tachograph', 'SRC', 'Psychotechnic', 'Status'],
    previewCols: [
      { key: 'name', labelTr: 'Ad Soyad', labelEn: 'Name' },
      { key: 'role', labelTr: 'Görev', labelEn: 'Role' },
      { key: 'phone', labelTr: 'Telefon', labelEn: 'Phone' },
      { key: 'assignedPlate', labelTr: 'Zimmetli Araç', labelEn: 'Unit' },
      { key: 'status', labelTr: 'Durum', labelEn: 'Status' },
    ],
    templateFileName: 'ASAV-Sablon-Personel.xlsx',
  },
  compliance: {
    headersTr: ['Plaka', 'Model', 'Belge Türü', 'Kurum', 'Poliçe No', 'Bitiş Tarihi', 'Kalan Gün', 'Tutar (₺)', 'Planlı'],
    headersEn: ['Plate', 'Model', 'Document Type', 'Provider', 'Policy No', 'Expiry Date', 'Days Left', 'Amount (TRY)', 'Scheduled'],
    previewCols: [
      { key: 'plate', labelTr: 'Plaka', labelEn: 'Plate' },
      { key: 'type', labelTr: 'Tür', labelEn: 'Type' },
      { key: 'provider', labelTr: 'Kurum', labelEn: 'Provider' },
      { key: 'expiryDate', labelTr: 'Bitiş', labelEn: 'Expiry' },
      { key: 'annualCostTry', labelTr: 'Tutar (₺)', labelEn: 'Amount' },
    ],
    templateFileName: 'ASAV-Sablon-Sigorta-Muayene.xlsx',
  },
  taxSgk: {
    headersTr: ['Kod', 'Açıklama', 'Kategori', 'Dönem', 'Vade', 'Kalan Gün', 'Tutar (₺)', 'Durum'],
    headersEn: ['Code', 'Description', 'Category', 'Period', 'Due Date', 'Days Left', 'Amount (TRY)', 'Status'],
    previewCols: [
      { key: 'code', labelTr: 'Kod', labelEn: 'Code' },
      { key: 'titleTr', labelTr: 'Açıklama', labelEn: 'Description' },
      { key: 'period', labelTr: 'Dönem', labelEn: 'Period' },
      { key: 'dueDate', labelTr: 'Vade', labelEn: 'Due Date' },
      { key: 'amountTry', labelTr: 'Tutar (₺)', labelEn: 'Amount' },
    ],
    templateFileName: 'ASAV-Sablon-SSK-Maliye.xlsx',
  },
  parts: {
    headersTr: ['DAF Kodu', 'Parça Adı', 'Kategori', 'Uyumlu Seri', 'Raf', 'Stok', 'Min Stok', 'Birim Fiyat (₺)'],
    headersEn: ['DAF SKU', 'Part Name', 'Category', 'Compatible', 'Bin', 'Stock', 'Min Stock', 'Unit Price (TRY)'],
    previewCols: [
      { key: 'sku', labelTr: 'DAF Kodu', labelEn: 'SKU' },
      { key: 'nameTr', labelTr: 'Parça Adı', labelEn: 'Part Name' },
      { key: 'binLocation', labelTr: 'Raf', labelEn: 'Bin' },
      { key: 'stock', labelTr: 'Stok', labelEn: 'Stock' },
      { key: 'unitPriceTry', labelTr: 'Birim Fiyat (₺)', labelEn: 'Price' },
    ],
    templateFileName: 'ASAV-Sablon-DAF-Parca.xlsx',
  },
};

export function normalizeHeader(s: string): string {
  return String(s || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
}

export function parseTrNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const raw = String(val ?? '').trim();
  if (!raw) return 0;
  let cleaned = raw.replace(/[^\d.,-]/g, '');
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function formatCellDate(val: unknown): string {
  if (val == null || val === '') return '';
  if (typeof val === 'number' && val > 25000 && val < 90000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('tr-TR');
    }
  }
  const str = String(val).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
  }
  return str;
}

export function computeDaysRemaining(dateStr: string): number {
  if (!dateStr) return 0;
  let parsed: Date | null = null;
  const trMatch = dateStr.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (trMatch) {
    parsed = new Date(Number(trMatch[3]), Number(trMatch[2]) - 1, Number(trMatch[1]));
  } else {
    const isoMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
      parsed = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
  }
  if (!parsed || Number.isNaN(parsed.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function buildNormalizedRow(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    const nk = normalizeHeader(k);
    if (nk) out[nk] = v;
  }
  return out;
}

function pickField(normRow: Record<string, unknown>, aliases: string[]): string {
  for (const alias of aliases) {
    const na = normalizeHeader(alias);
    if (na in normRow && String(normRow[na] ?? '').trim() !== '') {
      return String(normRow[na]).trim();
    }
  }
  const keys = Object.keys(normRow);
  for (const alias of aliases) {
    const na = normalizeHeader(alias);
    if (na.length < 3) continue;
    const hit = keys.find((k) => k.includes(na) || na.includes(k));
    if (hit && String(normRow[hit] ?? '').trim() !== '') {
      return String(normRow[hit]).trim();
    }
  }
  return '';
}

function mapShipmentStatus(raw: string): ShipmentStatus {
  const s = normalizeHeader(raw);
  if (s.includes('teslim') || s.includes('deliver')) return 'delivered';
  if (s.includes('gumruk') || s.includes('custom')) return 'customs';
  if (s.includes('gecik') || s.includes('delay')) return 'delayed';
  if (s.includes('yuklen') || s.includes('load')) return 'loading';
  return 'in_transit';
}

function mapVehicleStatus(raw: string): VehicleStatus {
  const s = normalizeHeader(raw);
  if (s.includes('sefer') || s.includes('yol') || s.includes('road')) return 'on_road';
  if (s.includes('yuklen') || s.includes('load')) return 'loading';
  if (s.includes('bakim') || s.includes('maint')) return 'maintenance';
  return 'idle';
}

function mapPaymentCategory(raw: string): PaymentCategory {
  const s = normalizeHeader(raw);
  if (s.includes('yakit') || s.includes('fuel') || s.includes('mazot')) return 'fuel';
  if (s.includes('parca') || s.includes('part')) return 'parts_supply';
  if (s.includes('bakim') || s.includes('servis') || s.includes('maint')) return 'maintenance';
  if (s.includes('hgs') || s.includes('ogs') || s.includes('otoyol') || s.includes('toll')) return 'toll_hgs';
  return 'freight_income';
}

function mapPaymentDirection(raw: string, category: PaymentCategory): PaymentDirection {
  const s = normalizeHeader(raw);
  if (s.includes('alacak') || s.includes('gelir') || s.includes('receiv') || s === 'in') return 'receivable';
  if (s.includes('odeme') || s.includes('gider') || s.includes('borc') || s.includes('payab')) return 'payable';
  return category === 'freight_income' ? 'receivable' : 'payable';
}

function mapPaymentStatus(raw: string): PaymentStatus {
  const s = normalizeHeader(raw);
  if (s.includes('odendi') || s.includes('paid') || s.includes('tahsil')) return 'paid';
  if (s.includes('gecik') || s.includes('over')) return 'overdue';
  return 'pending';
}

function mapPersonnelRole(raw: string): PersonnelRole {
  const s = normalizeHeader(raw);
  if (s.includes('teknis') || s.includes('usta') || s.includes('mech') || s.includes('tamir')) return 'mechanic';
  if (s.includes('operasyon') || s.includes('sevkiyat') || s.includes('plan') || s.includes('ops')) return 'operations';
  return 'driver';
}

function mapPersonnelStatus(raw: string): PersonnelStatus {
  const s = normalizeHeader(raw);
  if (s.includes('sefer') || s.includes('yol') || s.includes('trip')) return 'on_trip';
  if (s.includes('dinlen') || s.includes('rest')) return 'resting';
  if (s.includes('izin') || s.includes('leave')) return 'on_leave';
  return 'available';
}

function mapComplianceType(raw: string): ComplianceType {
  const s = normalizeHeader(raw);
  if (s.includes('kasko')) return 'kasko';
  if (s.includes('trafik') || s.includes('traffic')) return 'trafik';
  if (s.includes('cmr')) return 'cmr';
  if (s.includes('egzoz') || s.includes('emisyon') || s.includes('exhaust')) return 'egzoz';
  return 'tuvturk';
}

function mapTaxCategory(raw: string): TaxCategory {
  const s = normalizeHeader(raw);
  if (s.includes('sgk') || s.includes('ssk') || s.includes('prim')) return 'sgk';
  if (s.includes('muhtasar')) return 'muhtasar';
  if (s.includes('mtv')) return 'mtv';
  if (s.includes('gecici') || s.includes('kurum')) return 'gecici';
  return 'kdv';
}

function mapTaxStatus(raw: string): TaxStatus {
  const s = normalizeHeader(raw);
  if (s.includes('odendi') || s.includes('paid')) return 'paid';
  if (s.includes('onay') || s.includes('approv')) return 'approved';
  if (s.includes('gecik') || s.includes('over')) return 'overdue';
  return 'preparing';
}

function mapPartCategory(raw: string, fallback: PartCategory): PartCategory {
  const s = normalizeHeader(raw);
  if (s.includes('fren') || s.includes('disk') || s.includes('balata') || s.includes('brake')) return 'brake';
  if (s.includes('motor') || s.includes('engine') || s.includes('sensor')) return 'engine';
  if (s.includes('sanziman') || s.includes('aks') || s.includes('debriyaj') || s.includes('drive')) return 'drivetrain';
  if (s.includes('filtre') || s.includes('filter')) return 'filter';
  return fallback;
}

export async function parseImportFile(
  file: File,
  entity: ImportEntityType,
  defaultPartCategory: PartCategory = 'filter'
): Promise<ImportPreviewResult> {
  const XLSX = await loadStyledXlsx();
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) {
    return { items: [], totalRows: 0, skippedRows: 0, detectedHeaders: [] };
  }
  const rawRows = extractSmartSheetRows(XLSX, wb.Sheets[firstSheet]);

  const detectedHeaders = rawRows.length > 0 ? Object.keys(rawRows[0]) : [];
  const items: Record<string, unknown>[] = [];
  let skippedRows = 0;
  const ts = Date.now();
  const year = new Date().getFullYear();

  rawRows.forEach((raw, idx) => {
    const nr = buildNormalizedRow(raw);

    if (entity === 'shipments') {
      const plate = pickField(nr, ['plaka', 'plate', 'cekici']).toUpperCase();
      const origin = pickField(nr, ['cikis', 'origin', 'nereden', 'kalkis']);
      const destination = pickField(nr, ['varis', 'destination', 'nereye', 'hedef']);
      if (!plate && !origin && !destination) {
        skippedRows++;
        return;
      }
      const status = mapShipmentStatus(pickField(nr, ['durum', 'status']));
      const progressRaw = parseTrNumber(pickField(nr, ['ilerleme', 'progress', 'yuzde']));
      const item: Shipment = {
        id: pickField(nr, ['seferno', 'shipmentid', 'id']) || `YK-${year}-${String(idx + 1).padStart(4, '0')}`,
        plate,
        tractorModel: pickField(nr, ['model', 'aracmodel', 'tractormodel']),
        driverName: pickField(nr, ['sofor', 'surucu', 'driver']),
        origin,
        destination,
        cargo: pickField(nr, ['yuk', 'cargo', 'malzeme']),
        weightTons: parseTrNumber(pickField(nr, ['tonaj', 'weight', 'ton'])),
        progressPct: status === 'delivered' ? 100 : Math.min(100, Math.max(0, progressRaw)),
        eta: pickField(nr, ['tahminivaris', 'eta', 'varissaati']),
        departureTime: pickField(nr, ['cikissaati', 'departure']) || new Date().toLocaleDateString('tr-TR'),
        status,
        distanceKm: parseTrNumber(pickField(nr, ['mesafe', 'distance', 'km'])),
        freightAmountTry: parseTrNumber(pickField(nr, ['navlun', 'freight', 'tutar', 'ucret'])),
        notes: pickField(nr, ['not', 'notes', 'aciklama']),
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (entity === 'vehicles') {
      const plate = pickField(nr, ['plaka', 'plate', 'cekici']).toUpperCase();
      if (!plate) {
        skippedRows++;
        return;
      }
      const item: Vehicle = {
        id: `V-${ts}-${idx}`,
        plate,
        trailerPlate: pickField(nr, ['dorse', 'trailer']).toUpperCase(),
        model: pickField(nr, ['model', 'aracmodel']),
        year: parseTrNumber(pickField(nr, ['yil', 'year'])) || year,
        status: mapVehicleStatus(pickField(nr, ['durum', 'status'])),
        driverName: pickField(nr, ['sofor', 'surucu', 'driver']),
        odometerKm: parseTrNumber(pickField(nr, ['kilometre', 'odometer', 'km'])),
        nextServiceKm: parseTrNumber(pickField(nr, ['sonrakibakim', 'nextservice', 'bakimkm'])),
        fuelAvgL100: parseTrNumber(pickField(nr, ['ortyakit', 'yakit', 'fuel'])),
        currentLocation: pickField(nr, ['konum', 'location', 'yer']),
        assignedRoute: pickField(nr, ['guzergah', 'rota', 'route']),
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (entity === 'payments') {
      const invoiceNo = pickField(nr, ['faturano', 'belgeno', 'invoiceno', 'ref']);
      const counterparty = pickField(nr, ['cari', 'firma', 'kurum', 'musteri', 'counterparty']);
      const amountTry = parseTrNumber(pickField(nr, ['tutar', 'amount', 'bedel', 'fiyat']));
      if (!invoiceNo && !counterparty && amountTry <= 0) {
        skippedRows++;
        return;
      }
      const category = mapPaymentCategory(pickField(nr, ['kategori', 'category', 'tur']));
      const direction = mapPaymentDirection(pickField(nr, ['yon', 'direction', 'tip']), category);
      const item: PaymentItem = {
        id: `PAY-${ts}-${idx}`,
        invoiceNo: invoiceNo || `FT-${year}-${idx + 1}`,
        counterparty,
        category,
        direction,
        dueDate: formatCellDate(pickField(nr, ['vade', 'duedate', 'tarih'])),
        amountTry,
        status: mapPaymentStatus(pickField(nr, ['durum', 'status'])),
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (entity === 'personnel') {
      const name = pickField(nr, ['adsoyad', 'isim', 'personel', 'fullname', 'name']);
      if (!name) {
        skippedRows++;
        return;
      }
      const item: Personnel = {
        id: `P-${ts}-${idx}`,
        name,
        role: mapPersonnelRole(pickField(nr, ['gorev', 'rol', 'role', 'unvan'])),
        phone: pickField(nr, ['telefon', 'tel', 'phone', 'gsm']),
        assignedPlate: pickField(nr, ['zimmetliarac', 'plaka', 'assignedtruck', 'arac']).toUpperCase(),
        status: mapPersonnelStatus(pickField(nr, ['durum', 'status'])),
        srcExpiry: formatCellDate(pickField(nr, ['src', 'srctarihi'])),
        psikoteknikExpiry: formatCellDate(pickField(nr, ['psikoteknik', 'psiko', 'psychotechnic'])),
        weeklyDriveHours: parseTrNumber(pickField(nr, ['haftaliktakograf', 'takograf', 'tachograph'])),
        maxDriveHours: 56,
        rating: 5.0,
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (entity === 'compliance') {
      const plate = pickField(nr, ['plaka', 'plate']).toUpperCase();
      const policyNo = pickField(nr, ['policeno', 'belgeno', 'policyno']);
      if (!plate && !policyNo) {
        skippedRows++;
        return;
      }
      const expiryDate = formatCellDate(pickField(nr, ['bitistarihi', 'expirydate', 'vade', 'tarih']));
      const daysRaw = pickField(nr, ['kalangun', 'daysleft']);
      const daysRemaining = daysRaw ? parseTrNumber(daysRaw) : computeDaysRemaining(expiryDate);
      const plannedRaw = normalizeHeader(pickField(nr, ['planli', 'yenilemeplanli', 'scheduled']));
      const item: ComplianceItem = {
        id: `CMP-${ts}-${idx}`,
        plate,
        vehicleModel: pickField(nr, ['model', 'aracmodel']),
        type: mapComplianceType(pickField(nr, ['belgeturu', 'tur', 'type', 'doctype'])),
        provider: pickField(nr, ['kurum', 'sigorta', 'provider', 'insurer']),
        policyNo,
        expiryDate,
        daysRemaining,
        annualCostTry: parseTrNumber(pickField(nr, ['tutar', 'prim', 'bedel', 'amount'])),
        renewalScheduled: plannedRaw === 'evet' || plannedRaw === 'yes' || plannedRaw === 'true' || plannedRaw === '1',
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (entity === 'taxSgk') {
      const code = pickField(nr, ['kod', 'code', 'beyanname']);
      const titleTr = pickField(nr, ['aciklama', 'baslik', 'title', 'description']);
      if (!code && !titleTr) {
        skippedRows++;
        return;
      }
      const dueDate = formatCellDate(pickField(nr, ['vade', 'duedate', 'tarih']));
      const daysRaw = pickField(nr, ['kalangun', 'daysleft']);
      const daysRemaining = daysRaw ? parseTrNumber(daysRaw) : computeDaysRemaining(dueDate);
      const item: TaxSgkItem = {
        id: `TAX-${ts}-${idx}`,
        code: code || `BYN-${idx + 1}`,
        titleTr: titleTr || code,
        titleEn: titleTr || code,
        category: mapTaxCategory(pickField(nr, ['kategori', 'category', 'tur']) || code),
        period: pickField(nr, ['donem', 'period']),
        dueDate,
        daysRemaining,
        amountTry: parseTrNumber(pickField(nr, ['tutar', 'amount', 'bedel'])),
        status: mapTaxStatus(pickField(nr, ['durum', 'status'])),
      };
      items.push(item as unknown as Record<string, unknown>);
      return;
    }

    if (entity === 'parts') {
      const sku = pickField(nr, ['dafkodu', 'kodu', 'sku', 'parcakodu']).toUpperCase();
      const nameTr = pickField(nr, ['parcaadi', 'partname', 'adi', 'aciklama']);
      if (!sku && !nameTr) {
        skippedRows++;
        return;
      }
      const item: SparePart = {
        id: `SP-${ts}-${idx}`,
        sku: sku || `DAF-${idx + 1}`,
        nameTr: nameTr || sku,
        nameEn: nameTr || sku,
        category: mapPartCategory(pickField(nr, ['kategori', 'category', 'grup']), defaultPartCategory),
        compatibleModels: pickField(nr, ['uyumluseri', 'uyumlu', 'compatible', 'model']),
        stock: parseTrNumber(pickField(nr, ['stok', 'stock', 'adet', 'miktar'])),
        minStock: parseTrNumber(pickField(nr, ['minstok', 'minstock', 'minimum'])),
        unitPriceTry: parseTrNumber(pickField(nr, ['birimfiyat', 'fiyat', 'unitprice', 'price'])),
        binLocation: pickField(nr, ['raf', 'rafkonumu', 'binlocation', 'bin']),
        lastRestocked: formatCellDate(pickField(nr, ['songiris', 'lastrestocked'])) || new Date().toLocaleDateString('tr-TR'),
      };
      items.push(item as unknown as Record<string, unknown>);
    }
  });

  return {
    items,
    totalRows: rawRows.length,
    skippedRows,
    detectedHeaders,
  };
}

const TEMPLATE_EXAMPLES: Record<ImportEntityType, { title: string; row: Record<string, unknown> }> = {
  shipments: {
    title: 'Aktif Seferler Yükleme Şablonu',
    row: {
      Plaka: '54 AOE 977',
      Şoför: 'Hamit Bayrak',
      Çıkış: 'Sakarya',
      Varış: 'İstanbul Ambarlı',
      Yük: 'Otomotiv Parçası',
      'Tonaj (t)': 22,
      'Navlun (₺)': 35000,
      'Mesafe (km)': 165,
      Durum: 'Yolda',
      'Tahmini Varış': '18:30',
      Not: 'Örnek sefer kaydı',
    },
  },
  vehicles: {
    title: 'Filo Araçları Yükleme Şablonu',
    row: {
      Plaka: '54 AOE 977',
      Dorse: '54 ACY 854',
      Model: 'DAF XF 480',
      Yıl: 2023,
      Şoför: 'Hamit Bayrak',
      Durum: 'Seferde',
      Kilometre: 248500,
      'Sonraki Bakım': 270000,
      'Ort. Yakıt': 31.5,
      Konum: 'Sakarya - Gebze',
      Güzergâh: 'Sakarya → İstanbul',
    },
  },
  payments: {
    title: 'Ödemeler ve Cari Yükleme Şablonu',
    row: {
      'Fatura No': 'FT-2026-001',
      Cari: 'Örnek Lojistik A.Ş.',
      Kategori: 'Navlun Geliri',
      Yön: 'Alacak (+)',
      Vade: '15.12.2026',
      'Tutar (₺)': 45000,
      Durum: 'Bekliyor',
    },
  },
  personnel: {
    title: 'Personel Yükleme Şablonu',
    row: {
      'Ad Soyad': 'Ahmet Yılmaz',
      Görev: 'Uzun Yol Şoförü',
      Telefon: '0532 000 00 00',
      'Zimmetli Araç': '54 AOE 977',
      'Haftalık Takograf (sa)': 38,
      SRC: '12.10.2028',
      Psikoteknik: '12.10.2028',
      Durum: 'Göreve Hazır',
    },
  },
  compliance: {
    title: 'Sigorta ve Muayene Yükleme Şablonu',
    row: {
      Plaka: '54 AOE 977',
      Model: 'DAF XF 480',
      'Belge Türü': 'TÜVTÜRK Muayene',
      Kurum: 'TÜVTÜRK Sakarya',
      'Poliçe No': 'MUY-2026-101',
      'Bitiş Tarihi': '25.12.2026',
      'Kalan Gün': 23,
      'Tutar (₺)': 4250,
      Planlı: 'Evet',
    },
  },
  taxSgk: {
    title: 'SSK ve Maliye Yükleme Şablonu',
    row: {
      Kod: 'SGK-2026-11',
      Açıklama: 'Kasım 2026 SGK Prim Tahakkuku',
      Kategori: 'SGK',
      Dönem: '2026-11',
      Vade: '30.12.2026',
      'Kalan Gün': 28,
      'Tutar (₺)': 82500,
      Durum: 'Hazırlanıyor',
    },
  },
  parts: {
    title: 'DAF Yedek Parça Yükleme Şablonu',
    row: {
      'DAF Kodu': 'DAF-192837',
      'Parça Adı': 'DAF XF Euro 6 Yağ Filtre Seti',
      Kategori: 'Filtre Grubu',
      'Uyumlu Seri': 'DAF XF / XG 480',
      Raf: 'A-12',
      Stok: 8,
      'Min Stok': 3,
      'Birim Fiyat (₺)': 2450,
    },
  },
};

export async function downloadImportTemplate(
  entity: ImportEntityType,
  _lang: Language = 'tr'
): Promise<void> {
  const spec = ENTITY_COLUMNS[entity];
  const tpl = TEMPLATE_EXAMPLES[entity];
  await exportSheetToExcel('Şablon', spec.templateFileName, [tpl.row], {
    title: tpl.title,
    isTemplate: true,
    showTotals: false,
  });
}
