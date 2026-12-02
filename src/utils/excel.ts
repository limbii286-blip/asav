import type * as XLSXType from 'xlsx';
import {
  ComplianceType,
  DashboardSnapshot,
  Language,
  MonthlyTripRow,
  MonthlyVehicleSheet,
  PartCategory,
  PartRequestStatus,
  PaymentCategory,
  PaymentDirection,
  PaymentStatus,
  PersonnelRole,
  PersonnelStatus,
  ShipmentStatus,
  TaxCategory,
  TaxStatus,
  VehicleStatus,
} from '../types';

export interface StyledSheetOptions {
  title?: string;
  subtitle?: string;
  showTotals?: boolean;
  isKeyValue?: boolean;
  isTemplate?: boolean;
}

// ============================================================================
// %100 Türkçe Durum / Kategori / Rol Çeviri Yardımcıları
// ============================================================================

const SHIPMENT_STATUS_TR: Record<string, string> = {
  in_transit: 'Yolda',
  loading: 'Yükleniyor',
  customs: 'Gümrükte',
  delayed: 'Gecikmeli',
  delivered: 'Teslim Edildi',
};

const VEHICLE_STATUS_TR: Record<string, string> = {
  on_road: 'Seferde',
  loading: 'Yükleniyor',
  maintenance: 'Bakımda',
  idle: 'Garajda / Müsait',
};

const IGNITION_TR: Record<string, string> = {
  on: 'Açık',
  idle: 'Rölanti',
  off: 'Kapalı',
};

const PAYMENT_CATEGORY_TR: Record<string, string> = {
  freight_income: 'Navlun Geliri',
  fuel: 'Akaryakıt',
  parts_supply: 'DAF Parça Tedarik',
  maintenance: 'Dış Servis / Bakım',
  toll_hgs: 'Otoyol / HGS / Köprü',
};

const PAYMENT_DIRECTION_TR: Record<string, string> = {
  receivable: 'Alacak (+)',
  payable: 'Ödeme (-)',
};

const PAYMENT_STATUS_TR: Record<string, string> = {
  paid: 'Ödendi',
  pending: 'Bekliyor',
  overdue: 'Gecikmiş',
};

const PERSONNEL_ROLE_TR: Record<string, string> = {
  driver: 'Uzun Yol Şoförü',
  mechanic: 'DAF Atölye Teknisyeni',
  operations: 'Operasyon & Sevkiyat',
};

const PERSONNEL_STATUS_TR: Record<string, string> = {
  on_trip: 'Seferde',
  resting: 'Dinlenmede',
  available: 'Göreve Hazır',
  on_leave: 'İzinli',
};

const COMPLIANCE_TYPE_TR: Record<string, string> = {
  tuvturk: 'TÜVTÜRK Muayene',
  kasko: 'Filo Kasko',
  trafik: 'Zorunlu Trafik',
  cmr: 'CMR Taşıyıcı Sorumluluk',
  egzoz: 'Egzoz Emisyon',
};

const TAX_CATEGORY_TR: Record<string, string> = {
  sgk: 'SGK',
  kdv: 'KDV',
  muhtasar: 'Muhtasar',
  mtv: 'MTV',
  gecici: 'Geçici Vergi',
};

const TAX_STATUS_TR: Record<string, string> = {
  paid: 'Ödendi',
  approved: 'Onaylandı',
  preparing: 'Hazırlanıyor',
  overdue: 'Gecikmiş',
};

const PART_CATEGORY_TR: Record<string, string> = {
  filter: 'Filtre Grubu',
  brake: 'Fren Sistemi',
  engine: 'Motor & Soğutma',
  drivetrain: 'Şanzıman & Yürüyen',
};

const PART_REQUEST_STATUS_TR: Record<string, string> = {
  pending: 'Bekliyor',
  approved: 'Onaylandı',
  installing: 'Montajda',
  completed: 'Tamamlandı',
};

export function trShipmentStatus(status: ShipmentStatus | string | undefined): string {
  if (!status) return '—';
  return SHIPMENT_STATUS_TR[status] || status;
}

export function trVehicleStatus(status: VehicleStatus | string | undefined): string {
  if (!status) return '—';
  return VEHICLE_STATUS_TR[status] || status;
}

export function trIgnition(ignition: 'on' | 'idle' | 'off' | string | undefined): string {
  if (!ignition) return 'Kapalı';
  return IGNITION_TR[ignition] || ignition;
}

export function trPaymentCategory(category: PaymentCategory | string | undefined): string {
  if (!category) return '—';
  return PAYMENT_CATEGORY_TR[category] || category;
}

export function trPaymentDirection(direction: PaymentDirection | string | undefined): string {
  if (!direction) return '—';
  return PAYMENT_DIRECTION_TR[direction] || direction;
}

export function trPaymentStatus(status: PaymentStatus | string | undefined): string {
  if (!status) return '—';
  return PAYMENT_STATUS_TR[status] || status;
}

export function trPersonnelRole(role: PersonnelRole | string | undefined): string {
  if (!role) return '—';
  return PERSONNEL_ROLE_TR[role] || role;
}

export function trPersonnelStatus(status: PersonnelStatus | string | undefined): string {
  if (!status) return '—';
  return PERSONNEL_STATUS_TR[status] || status;
}

export function trComplianceType(type: ComplianceType | string | undefined): string {
  if (!type) return '—';
  return COMPLIANCE_TYPE_TR[type] || type;
}

export function trTaxCategory(category: TaxCategory | string | undefined): string {
  if (!category) return '—';
  return TAX_CATEGORY_TR[category] || category;
}

export function trTaxStatus(status: TaxStatus | string | undefined): string {
  if (!status) return '—';
  return TAX_STATUS_TR[status] || status;
}

export function trPartCategory(category: PartCategory | string | undefined): string {
  if (!category) return '—';
  return PART_CATEGORY_TR[category] || category;
}

export function trPartRequestStatus(status: PartRequestStatus | string | undefined): string {
  if (!status) return '—';
  return PART_REQUEST_STATUS_TR[status] || status;
}

const ALL_ENUM_TR: Record<string, string> = {
  ...SHIPMENT_STATUS_TR,
  ...VEHICLE_STATUS_TR,
  ...IGNITION_TR,
  ...PAYMENT_CATEGORY_TR,
  ...PAYMENT_DIRECTION_TR,
  ...PAYMENT_STATUS_TR,
  ...PERSONNEL_ROLE_TR,
  ...PERSONNEL_STATUS_TR,
  ...COMPLIANCE_TYPE_TR,
  ...TAX_CATEGORY_TR,
  ...TAX_STATUS_TR,
  ...PART_CATEGORY_TR,
  ...PART_REQUEST_STATUS_TR,
};

export function trAnyEnumLabel(value: unknown): string {
  if (value === true) return 'Evet';
  if (value === false) return 'Hayır';
  const raw = String(value ?? '').trim();
  if (!raw) return '—';
  return ALL_ENUM_TR[raw] || raw;
}

// ============================================================================
// Sayfa & Dosya Adı Yardımcıları
// ============================================================================

export function sanitizeSheetName(name: string, usedNames: Set<string>): string {
  const cleaned = String(name || 'Sayfa')
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = (cleaned || 'Sayfa').slice(0, 31);
  if (!usedNames.has(base)) {
    usedNames.add(base);
    return base;
  }
  let idx = 2;
  while (idx < 100) {
    const suffix = ` (${idx})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    idx++;
  }
  const fallback = `Sayfa-${usedNames.size + 1}`.slice(0, 31);
  usedNames.add(fallback);
  return fallback;
}

export function sanitizeFileName(name: string): string {
  const cleaned = String(name || 'ASAV-Rapor.xlsx')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .trim();
  return cleaned.endsWith('.xlsx') ? cleaned : `${cleaned}.xlsx`;
}

// ============================================================================
// Kurumsal Tasarımlı Excel Stil Motoru (xlsx-js-style)
// ============================================================================

type CellStyle = Record<string, unknown>;

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const BORDER_HEADER = {
  top: { style: 'thin', color: { rgb: '0B2147' } },
  bottom: { style: 'medium', color: { rgb: 'A81B33' } },
  left: { style: 'thin', color: { rgb: '24477A' } },
  right: { style: 'thin', color: { rgb: '24477A' } },
};

const BORDER_TOTAL = {
  top: { style: 'medium', color: { rgb: '0B2147' } },
  bottom: { style: 'double', color: { rgb: '0B2147' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const STYLE_BANNER: CellStyle = {
  fill: { patternType: 'solid', fgColor: { rgb: '0B2147' } },
  font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
};

const STYLE_SUBTITLE: CellStyle = {
  fill: { patternType: 'solid', fgColor: { rgb: 'EEF2F7' } },
  font: { name: 'Calibri', sz: 9.5, italic: true, color: { rgb: '334155' } },
  alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
  border: {
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  },
};

const STYLE_HEADER: CellStyle = {
  fill: { patternType: 'solid', fgColor: { rgb: '16325C' } },
  font: { name: 'Calibri', sz: 10.5, bold: true, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: BORDER_HEADER,
};

function normalizeTrUpper(s: string): string {
  return String(s || '')
    .replace(/i/g, 'İ')
    .replace(/ı/g, 'I')
    .toUpperCase();
}

function isCurrencyHeader(header: string): boolean {
  const u = normalizeTrUpper(header);
  if (
    u.includes('DURUM') ||
    u.includes('TARİH') ||
    u.includes('NO') ||
    u.includes('ADED') ||
    u.includes('SAYI') ||
    u.includes('ORAN') ||
    u.includes('%') ||
    u.includes('SEVİYE') ||
    u.includes('ORT.') ||
    u.includes('L/100') ||
    u.includes('UYARI') ||
    u.includes('KOD') ||
    u.includes('PLAKA')
  ) {
    return false;
  }
  return (
    u.includes('₺') ||
    u.includes('TUTAR') ||
    u.includes('FATURA') ||
    u.includes('HARCIRAH') ||
    u.includes('YAKIT') ||
    u.includes('MASRAF') ||
    u.includes('GİDER') ||
    u.includes('NET') ||
    u.includes('NAVLUN') ||
    u.includes('FİYAT') ||
    u.includes('ALACAK') ||
    u.includes('BORÇ') ||
    u.includes('KAZANÇ') ||
    u.includes('TAHSİL') ||
    u.includes('KOMİSYON') ||
    u.includes('HGS') ||
    u.includes('ÖDEME') ||
    u.includes('BEDEL')
  );
}

function isNonSummableNumericHeader(header: string): boolean {
  const u = normalizeTrUpper(header);
  return (
    u === 'NO' ||
    u === 'SEFER' ||
    u.includes('SEFER NO') ||
    u.includes('YIL') ||
    u.includes('KALAN GÜN') ||
    u.includes('HIZ') ||
    u.includes('%') ||
    u.includes('İLERLEME') ||
    u.includes('ENLEM') ||
    u.includes('BOYLAM') ||
    u.includes('ORT.') ||
    u.includes('KİLOMETRE') ||
    u.includes('SONRAKİ BAKIM') ||
    u.includes('MİN STOK') ||
    u.includes('BİRİM FİYAT')
  );
}

function isDecimalHeader(header: string): boolean {
  const u = normalizeTrUpper(header);
  return (
    u.includes('TONAJ') ||
    u.includes('L/100') ||
    u.includes('ORT.') ||
    u.includes('ENLEM') ||
    u.includes('BOYLAM')
  );
}

function getSemanticStatusColors(valStr: string): { bg: string; fg: string } | null {
  const u = normalizeTrUpper(valStr).trim();
  if (!u) return null;
  if (
    u === 'ÖDENDİ' ||
    u === 'TESLİM EDİLDİ' ||
    u === 'SEFERDE' ||
    u === 'GÖREVE HAZIR' ||
    u === 'AÇIK' ||
    u === 'TAMAMLANDI' ||
    u === 'ONAYLANDI' ||
    u === 'EVET' ||
    u === 'ALACAK (+)'
  ) {
    return { bg: 'ECFDF5', fg: '065F46' };
  }
  if (
    u === 'BEKLİYOR' ||
    u === 'HAZIRLANIYOR' ||
    u === 'YOLDA' ||
    u === 'YÜKLENİYOR' ||
    u === 'RÖLANTİ' ||
    u === 'DİNLENMEDE' ||
    u === 'GÜMRÜKTE' ||
    u === 'MONTAJDA' ||
    u === 'İZİNLİ'
  ) {
    return { bg: 'FFFBEB', fg: '92400E' };
  }
  if (
    u === 'GECİKMİŞ' ||
    u === 'GECİKMELİ' ||
    u === 'KAPALI' ||
    u === 'BAKIMDA' ||
    u === 'SÜRESİ DOLMUŞ' ||
    u.includes('VADESİ GEÇ') ||
    u === 'ÖDEME (-)'
  ) {
    return { bg: 'FEF2F2', fg: '991B1B' };
  }
  return null;
}

function formatDateTimeTr(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

export async function loadStyledXlsx(): Promise<typeof XLSXType> {
  const mod = (await import('xlsx-js-style')) as unknown as { default?: typeof XLSXType };
  return (mod.default || mod) as unknown as typeof XLSXType;
}

export function appendStyledSheet(
  XLSX: typeof XLSXType,
  wb: XLSXType.WorkBook,
  sheetName: string,
  rows: Record<string, unknown>[],
  usedNames: Set<string>,
  options: StyledSheetOptions = {}
): string {
  const safeSheetName = sanitizeSheetName(sheetName, usedNames);
  const safeRows = rows.length > 0 ? rows : [{ Bilgi: 'Kayıt bulunmamaktadır.' }];
  const headers = Object.keys(safeRows[0]);
  const colCount = Math.max(1, headers.length);

  const titleText = `ADA SAKARYA AĞIR VASITA (ASAV) — ${options.title || sheetName}`;
  const subtitleText =
    options.subtitle ||
    (options.isTemplate
      ? 'Şablon Talimatı: 3. satırdaki başlıkları değiştirmeden 4. satırdan itibaren Türkçe verilerinizi girip portala yükleyebilirsiniz.'
      : `Rapor Tarihi: ${formatDateTimeTr()}  |  Toplam Kayıt: ${rows.length}  |  Para Birimi: Türk Lirası (₺)`);

  // Build AOA rows:
  // Row 0 (Excel Row 1): Title Banner
  // Row 1 (Excel Row 2): Subtitle Metadata
  // Row 2 (Excel Row 3): Column Headers
  // Row 3..N (Excel Row 4..): Data Rows
  const aoa: unknown[][] = [
    [titleText, ...Array(colCount - 1).fill('')],
    [subtitleText, ...Array(colCount - 1).fill('')],
    headers,
  ];

  safeRows.forEach((row) => {
    aoa.push(headers.map((h) => row[h] ?? ''));
  });

  // Determine which columns should be summed in GENEL TOPLAM
  const shouldAddTotals =
    options.showTotals !== false &&
    !options.isKeyValue &&
    !options.isTemplate &&
    rows.length > 0 &&
    colCount > 1;

  const summableCols = new Set<number>();
  if (shouldAddTotals) {
    headers.forEach((h, cIdx) => {
      if (cIdx === 0 || isNonSummableNumericHeader(h)) return;
      const hasNumeric = rows.some((r) => typeof r[h] === 'number' && Number.isFinite(r[h] as number));
      const looksNumericTotal =
        isCurrencyHeader(h) ||
        normalizeTrUpper(h).includes('ADET') ||
        normalizeTrUpper(h).includes('SEFER ADEDİ') ||
        normalizeTrUpper(h).includes('TOPLAM SEFER') ||
        normalizeTrUpper(h).includes('STOK') ||
        normalizeTrUpper(h).includes('TONAJ') ||
        normalizeTrUpper(h).includes('MESAFE');
      if (hasNumeric && looksNumericTotal) {
        summableCols.add(cIdx);
      }
    });
  }

  const hasTotalsRow = shouldAddTotals && summableCols.size > 0;
  if (hasTotalsRow) {
    const totalRow: unknown[] = headers.map((h, cIdx) => {
      if (cIdx === 0) return 'GENEL TOPLAM';
      if (!summableCols.has(cIdx)) return '';
      return rows.reduce((sum, r) => {
        const val = r[h];
        return sum + (typeof val === 'number' && Number.isFinite(val) ? val : 0);
      }, 0);
    });
    aoa.push(totalRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Merge banner & subtitle across all columns
  if (colCount > 1) {
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
    ];
  }

  // Row heights
  const rowHeights: Array<{ hpt: number }> = [
    { hpt: 32 },
    { hpt: 20 },
    { hpt: 28 },
    ...safeRows.map(() => ({ hpt: 22 })),
  ];
  if (hasTotalsRow) {
    rowHeights.push({ hpt: 26 });
  }
  ws['!rows'] = rowHeights;

  // Apply cell styles
  for (let c = 0; c < colCount; c++) {
    const bannerAddr = XLSX.utils.encode_cell({ r: 0, c });
    if (ws[bannerAddr]) {
      (ws[bannerAddr] as unknown as { s: CellStyle }).s = STYLE_BANNER;
    }
    const subAddr = XLSX.utils.encode_cell({ r: 1, c });
    if (ws[subAddr]) {
      (ws[subAddr] as unknown as { s: CellStyle }).s = STYLE_SUBTITLE;
    }
    const hdrAddr = XLSX.utils.encode_cell({ r: 2, c });
    if (ws[hdrAddr]) {
      (ws[hdrAddr] as unknown as { s: CellStyle }).s = STYLE_HEADER;
    }
  }

  // Track max display width per column
  const colWidths = headers.map((h) => Math.max(12, h.length + 4));

  for (let rIdx = 0; rIdx < safeRows.length; rIdx++) {
    const excelRow = rIdx + 3;
    const zebraBg = rIdx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';

    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      const addr = XLSX.utils.encode_cell({ r: excelRow, c: cIdx });
      const cell = ws[addr] as (XLSXType.CellObject & { s?: CellStyle }) | undefined;
      if (!cell) continue;

      const header = headers[cIdx];
      const val = cell.v;
      const isNum = typeof val === 'number' && Number.isFinite(val);
      const isCurrency =
        isNum &&
        (isCurrencyHeader(header) ||
          (options.isKeyValue &&
            cIdx === 1 &&
            typeof safeRows[rIdx]?.[headers[0]] === 'string' &&
            String(safeRows[rIdx][headers[0]]).includes('₺')));

      let numFmt: string | undefined;
      let horiz: 'left' | 'right' | 'center' = 'left';

      if (isCurrency) {
        numFmt = '#,##0.00 "₺"';
        horiz = 'right';
      } else if (isNum) {
        numFmt = isDecimalHeader(header) ? '#,##0.##' : '#,##0';
        horiz = 'right';
      }

      const strVal = val == null ? '' : String(val);
      const semantic = !isNum ? getSemanticStatusColors(strVal) : null;

      const fontStyle: Record<string, unknown> = {
        name: 'Calibri',
        sz: 10,
        color: { rgb: semantic ? semantic.fg : options.isKeyValue && cIdx === 0 ? '0B2147' : '1E293B' },
        bold: Boolean(semantic) || (Boolean(options.isKeyValue) && cIdx === 0),
      };

      const cellStyle: CellStyle = {
        fill: { patternType: 'solid', fgColor: { rgb: semantic ? semantic.bg : zebraBg } },
        font: fontStyle,
        alignment: {
          horizontal: semantic ? 'center' : horiz,
          vertical: 'center',
          wrapText: strVal.length > 36,
        },
        border: BORDER_THIN,
      };

      if (numFmt) {
        cellStyle.numFmt = numFmt;
        cell.z = numFmt;
      }

      cell.s = cellStyle;

      // Update column width estimate
      const displayLen = isCurrency
        ? `${Number(val).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺`.length + 3
        : isNum
        ? Number(val).toLocaleString('tr-TR').length + 3
        : strVal.length + 3;
      colWidths[cIdx] = Math.max(colWidths[cIdx], displayLen);
    }
  }

  // Style GENEL TOPLAM row & inject SUM formulas
  if (hasTotalsRow) {
    const totalExcelRow = safeRows.length + 3;
    const firstDataRowNum = 4; // 1-based Excel row
    const lastDataRowNum = safeRows.length + 3; // 1-based Excel row

    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      const addr = XLSX.utils.encode_cell({ r: totalExcelRow, c: cIdx });
      const cell = ws[addr] as (XLSXType.CellObject & { s?: CellStyle; f?: string }) | undefined;
      if (!cell) continue;

      const header = headers[cIdx];
      const isSumCol = summableCols.has(cIdx);
      const isCurr = isSumCol && isCurrencyHeader(header);

      if (isSumCol) {
        const colLetter = XLSX.utils.encode_col(cIdx);
        cell.f = `SUM(${colLetter}${firstDataRowNum}:${colLetter}${lastDataRowNum})`;
      }

      const numFmt = isSumCol ? (isCurr ? '#,##0.00 "₺"' : isDecimalHeader(header) ? '#,##0.##' : '#,##0') : undefined;
      const cellStyle: CellStyle = {
        fill: { patternType: 'solid', fgColor: { rgb: 'E2E8F0' } },
        font: { name: 'Calibri', sz: 10.5, bold: true, color: { rgb: '0B2147' } },
        alignment: {
          horizontal: isSumCol ? 'right' : 'left',
          vertical: 'center',
        },
        border: BORDER_TOTAL,
      };
      if (numFmt) {
        cellStyle.numFmt = numFmt;
        cell.z = numFmt;
      }
      cell.s = cellStyle;

      if (isSumCol && typeof cell.v === 'number') {
        const sumLen = isCurr
          ? `${cell.v.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺`.length + 4
          : cell.v.toLocaleString('tr-TR').length + 4;
        colWidths[cIdx] = Math.max(colWidths[cIdx], sumLen);
      }
    }
  }

  ws['!cols'] = headers.map((h, idx) => {
    const minW = isCurrencyHeader(h) ? 18 : 12;
    return { wch: Math.min(46, Math.max(minW, colWidths[idx])) };
  });

  if (!options.isKeyValue && !options.isTemplate && rows.length > 0) {
    const lastColLetter = XLSX.utils.encode_col(colCount - 1);
    const lastRowNum = safeRows.length + 3;
    ws['!autofilter'] = { ref: `A3:${lastColLetter}${lastRowNum}` };
  }

  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  return safeSheetName;
}

// ============================================================================
// Tek Sayfa ve Tam Operasyon Workbook Dışa Aktarımı
// ============================================================================

export async function exportSheetToExcel(
  sheetName: string,
  fileName: string,
  rows: Record<string, unknown>[],
  options: StyledSheetOptions = {}
): Promise<void> {
  const XLSX = await loadStyledXlsx();
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  appendStyledSheet(XLSX, wb, sheetName, rows, usedNames, options);
  XLSX.writeFile(wb, sanitizeFileName(fileName));
}

function calcMonthlyTripExpense(t: MonthlyTripRow): number {
  return (t.hgs || 0) + (t.commission || 0) + (t.allowance || 0) + (t.fuel || 0) + (t.otherExpense || 0);
}

function calcMonthlySheetTotals(s: MonthlyVehicleSheet) {
  let totalInvoice = 0;
  let collected = 0;
  let pending = 0;
  let totalExpense = 0;
  s.trips.forEach((t) => {
    totalInvoice += t.invoiceAmount || 0;
    if (t.paymentStatus === 'ÖDENDİ') collected += t.invoiceAmount || 0;
    else pending += t.invoiceAmount || 0;
    totalExpense += calcMonthlyTripExpense(t);
  });
  return {
    tripCount: s.trips.length,
    totalInvoice,
    collected,
    pending,
    totalExpense,
    netProfit: totalInvoice - totalExpense,
  };
}

export function buildFullOperationsWorkbook(
  XLSX: typeof XLSXType,
  snapshot: DashboardSnapshot
): XLSXType.WorkBook {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  const monthlySheets = snapshot.monthlySheets || [];
  const firmDirectory = snapshot.firmDirectory || [];

  const pendingReceivables = snapshot.payments
    .filter((p) => p.direction === 'receivable' && p.status !== 'paid')
    .reduce((a, b) => a + b.amountTry, 0);
  const pendingPayables = snapshot.payments
    .filter((p) => p.direction === 'payable' && p.status !== 'paid')
    .reduce((a, b) => a + b.amountTry, 0);
  const openTaxSgk = snapshot.taxSgk
    .filter((t) => t.status !== 'paid')
    .reduce((a, b) => a + b.amountTry, 0);

  const monthlyTotals = monthlySheets.reduce(
    (acc, s) => {
      const st = calcMonthlySheetTotals(s);
      acc.trips += st.tripCount;
      acc.invoice += st.totalInvoice;
      acc.collected += st.collected;
      acc.pending += st.pending;
      acc.expense += st.totalExpense;
      acc.net += st.netProfit;
      return acc;
    },
    { trips: 0, invoice: 0, collected: 0, pending: 0, expense: 0, net: 0 }
  );

  // 1. Yönetici Özeti
  appendStyledSheet(
    XLSX,
    wb,
    'Yönetici Özeti',
    [
      { Alan: 'Şirket Unvanı', Değer: snapshot.companyProfile.legalName },
      {
        Alan: 'Yetkili Yönetici',
        Değer: `${snapshot.companyProfile.managerName} (${snapshot.companyProfile.managerRoleTr})`,
      },
      { Alan: 'Merkez Garaj', Değer: snapshot.companyProfile.hubAddress },
      { Alan: 'Yetki Belgesi', Değer: snapshot.companyProfile.transportLicense },
      { Alan: 'Rapor Tarihi', Değer: formatDateTimeTr() },
      {
        Alan: 'Aktif Sefer Sayısı',
        Değer: snapshot.shipments.filter((s) => s.status !== 'delivered').length,
      },
      { Alan: 'Toplam Sefer Sayısı', Değer: snapshot.shipments.length },
      { Alan: 'Kayıtlı Filo Araçları', Değer: snapshot.vehicles.length },
      { Alan: 'Aylık Filo Toplam Fatura (₺)', Değer: monthlyTotals.invoice },
      { Alan: 'Aylık Filo Tahsil Edilen (₺)', Değer: monthlyTotals.collected },
      { Alan: 'Aylık Filo Toplam Gider (₺)', Değer: monthlyTotals.expense },
      { Alan: 'Aylık Filo Net Kazanç (₺)', Değer: monthlyTotals.net },
      { Alan: 'Bekleyen Navlun Alacağı (₺)', Değer: pendingReceivables },
      { Alan: 'Bekleyen Borç / Gider (₺)', Değer: pendingPayables },
      { Alan: 'Açık SSK / Maliye Borcu (₺)', Değer: openTaxSgk },
    ],
    usedNames,
    { title: 'Yönetici Özeti', isKeyValue: true, showTotals: false }
  );

  // 2. Aylık Filo Özeti + Araç Sayfaları
  if (monthlySheets.length > 0) {
    appendStyledSheet(
      XLSX,
      wb,
      'Aylık Filo Özeti',
      monthlySheets.map((s) => {
        const st = calcMonthlySheetTotals(s);
        return {
          DÖNEM: s.monthLabel,
          'ARAÇ SAYFASI': s.sheetTitle,
          'ÇEKİCİ PLAKA': s.tractorPlate,
          'DORSE PLAKA': s.trailerPlate,
          'VARSAYILAN ŞOFÖR': s.defaultDriver,
          'SEFER ADEDİ': st.tripCount,
          'TOPLAM FATURA (₺)': st.totalInvoice,
          'TAHSİL EDİLEN (₺)': st.collected,
          'BEKLEYEN ALACAK (₺)': st.pending,
          'TOPLAM GİDER (₺)': st.totalExpense,
          'NET KAZANÇ (₺)': st.netProfit,
        };
      }),
      usedNames,
      { title: 'Araçlar Aylık Yönetim Özeti' }
    );

    monthlySheets.forEach((sheet) => {
      appendStyledSheet(
        XLSX,
        wb,
        sheet.sheetTitle,
        sheet.trips.map((tr) => {
          const exp = calcMonthlyTripExpense(tr);
          return {
            SEFER: tr.seq,
            'SEFER TARİHİ': tr.date,
            'ÇEKİCİ PLAKA': tr.tractorPlate,
            'DORSE PLAKA': tr.trailerPlate,
            ŞOFÖR: tr.driver,
            'NAKLİYE FİRMASI': tr.firm,
            'FATURA TUTARI (₺)': tr.invoiceAmount,
            'FATURA NO': tr.invoiceNo || '—',
            'PLANLANAN ÖDEME TARİHİ': tr.plannedPayDate || '—',
            'ÖDEME DURUMU': tr.paymentStatus === 'ÖDENDİ' ? 'Ödendi' : 'Bekliyor',
            'HGS (₺)': tr.hgs,
            'KOMİSYON (₺)': tr.commission,
            'HARCIRAH (₺)': tr.allowance,
            'YAKIT (₺)': tr.fuel,
            'DİĞER MASRAF (₺)': tr.otherExpense,
            'TOPLAM GİDER (₺)': exp,
            'NET SEFER TUTARI (₺)': tr.invoiceAmount - exp,
            'HİZMET ROTASI': tr.route,
            'İLETİŞİM NO': tr.phone || '—',
            'AÇIKLAMA / NOT': tr.note || '—',
          };
        }),
        usedNames,
        { title: `${sheet.monthLabel} · ${sheet.sheetTitle} Sefer Listesi` }
      );
    });
  }

  // 3. Firmalar Rehberi
  if (firmDirectory.length > 0) {
    const firmMap: Record<string, { tripCount: number; totalInvoice: number; pending: number }> = {};
    monthlySheets.forEach((s) => {
      s.trips.forEach((t) => {
        const key = (t.firm || '').trim().toLocaleUpperCase('tr-TR');
        if (!key) return;
        if (!firmMap[key]) firmMap[key] = { tripCount: 0, totalInvoice: 0, pending: 0 };
        firmMap[key].tripCount += 1;
        firmMap[key].totalInvoice += t.invoiceAmount || 0;
        if (t.paymentStatus !== 'ÖDENDİ') firmMap[key].pending += t.invoiceAmount || 0;
      });
    });

    appendStyledSheet(
      XLSX,
      wb,
      'Firmalar Rehberi',
      firmDirectory.map((f) => {
        const stats = firmMap[f.name.trim().toLocaleUpperCase('tr-TR')] || {
          tripCount: 0,
          totalInvoice: 0,
          pending: 0,
        };
        return {
          NO: f.no,
          'FİRMA ADI': f.name,
          'İLETİŞİM NO': f.phone || '—',
          'TOPLAM SEFER': stats.tripCount,
          'TOPLAM FATURA (₺)': stats.totalInvoice,
          'BEKLEYEN ALACAK (₺)': stats.pending,
        };
      }),
      usedNames,
      { title: 'Firmalar Rehberi & Cari Özeti' }
    );
  }

  // 4. Yakıt (Petrol)
  const fuelRows: Record<string, unknown>[] = [];
  monthlySheets.forEach((s) => {
    s.trips.forEach((t) => {
      if ((t.fuel || 0) > 0) {
        fuelRows.push({
          DÖNEM: s.monthLabel,
          TARİH: t.date,
          PLAKA: t.tractorPlate,
          ŞOFÖR: t.driver,
          FİRMA: t.firm,
          ROTA: t.route,
          'YAKIT TUTARI (₺)': t.fuel,
          NOT: t.note || '—',
        });
      }
    });
  });
  snapshot.payments
    .filter((p) => p.category === 'fuel')
    .forEach((p) => {
      fuelRows.push({
        DÖNEM: 'Cari Ödeme',
        TARİH: p.dueDate,
        PLAKA: '—',
        ŞOFÖR: '—',
        FİRMA: p.counterparty,
        ROTA: p.invoiceNo,
        'YAKIT TUTARI (₺)': p.amountTry,
        NOT: trPaymentStatus(p.status),
      });
    });
  if (fuelRows.length > 0) {
    appendStyledSheet(XLSX, wb, 'Yakıt (Petrol)', fuelRows, usedNames, {
      title: 'Yakıt (Petrol) Harcamaları',
    });
  }

  // 5. Aktif Seferler
  appendStyledSheet(
    XLSX,
    wb,
    'Aktif Seferler',
    snapshot.shipments.map((s) => ({
      'Sefer No': s.id,
      Plaka: s.plate,
      'Araç Modeli': s.tractorModel,
      Şoför: s.driverName,
      Çıkış: s.origin,
      Varış: s.destination,
      Yük: s.cargo,
      'Tonaj (t)': s.weightTons,
      'İlerleme (%)': s.progressPct,
      'Navlun (₺)': s.freightAmountTry,
      Durum: trShipmentStatus(s.status),
      'Tahmini Varış': s.eta,
      Not: s.notes || '—',
    })),
    usedNames,
    { title: 'Aktif Seferler & Yükler' }
  );

  // 6. Filo ve Trio Takip
  appendStyledSheet(
    XLSX,
    wb,
    'Filo ve Trio Takip',
    snapshot.vehicles.map((v) => ({
      Plaka: v.plate,
      Dorse: v.trailerPlate,
      'Araç Modeli': v.model,
      Yıl: v.year,
      Şoför: v.driverName,
      Durum: trVehicleStatus(v.status),
      Kilometre: v.odometerKm,
      'Sonraki Bakım (km)': v.nextServiceKm,
      'Ort. Yakıt (L/100km)': v.fuelAvgL100,
      'Hız (km/sa)': v.speedKmh ?? 0,
      Kontak: trIgnition(v.ignition),
      'Yakıt Seviyesi (%)': v.fuelLevelPct ?? 0,
      'Güncel Konum': v.currentLocation,
      Güzergâh: v.assignedRoute,
    })),
    usedNames,
    { title: 'Filo Durumu ve Trio Canlı Takip' }
  );

  // 7. Ödemeler
  appendStyledSheet(
    XLSX,
    wb,
    'Ödemeler',
    snapshot.payments.map((p) => ({
      'Belge / Fatura No': p.invoiceNo,
      'Cari / Kurum': p.counterparty,
      Kategori: trPaymentCategory(p.category),
      Yön: trPaymentDirection(p.direction),
      'Vade Tarihi': p.dueDate,
      'Tutar (₺)': p.amountTry,
      Durum: trPaymentStatus(p.status),
    })),
    usedNames,
    { title: 'Ödemeler ve Finansal Cari Hareketler' }
  );

  // 8. Personel
  appendStyledSheet(
    XLSX,
    wb,
    'Personel',
    snapshot.personnel.map((p) => ({
      'Ad Soyad': p.name,
      Görev: trPersonnelRole(p.role),
      Telefon: p.phone,
      'Zimmetli Araç': p.assignedPlate,
      Durum: trPersonnelStatus(p.status),
      'Takograf (sa)': `${p.weeklyDriveHours}/${p.maxDriveHours}`,
      'SRC Bitiş': p.srcExpiry,
      'Psikoteknik Bitiş': p.psikoteknikExpiry,
    })),
    usedNames,
    { title: 'Personel ve Şoför Listesi' }
  );

  // 9. Sigorta ve Muayene
  appendStyledSheet(
    XLSX,
    wb,
    'Sigorta ve Muayene',
    snapshot.compliance.map((c) => ({
      Plaka: c.plate,
      'Araç Modeli': c.vehicleModel,
      'Evrak Türü': trComplianceType(c.type),
      'Kurum / Sigorta': c.provider,
      'Poliçe No': c.policyNo,
      'Bitiş Tarihi': c.expiryDate,
      'Kalan Gün': c.daysRemaining,
      'Tutar (₺)': c.annualCostTry,
      'Yenileme Planlı': c.renewalScheduled ? 'Evet' : 'Hayır',
    })),
    usedNames,
    { title: 'Sigorta, Kasko ve TÜVTÜRK Muayene Takibi' }
  );

  // 10. SSK ve Maliye
  appendStyledSheet(
    XLSX,
    wb,
    'SSK ve Maliye',
    snapshot.taxSgk.map((t) => ({
      'Kod / Belge': t.code,
      Açıklama: t.titleTr,
      Kategori: trTaxCategory(t.category),
      Dönem: t.period,
      'Vade Tarihi': t.dueDate,
      'Kalan Gün': t.daysRemaining,
      'Tutar (₺)': t.amountTry,
      Durum: trTaxStatus(t.status),
    })),
    usedNames,
    { title: 'SSK ve Maliye Borç / Beyanname Takibi' }
  );

  // 11. DAF Yedek Parça
  appendStyledSheet(
    XLSX,
    wb,
    'DAF Yedek Parça',
    snapshot.parts.map((sp) => ({
      'DAF Parça Kodu': sp.sku,
      'Parça Adı': sp.nameTr,
      Kategori: trPartCategory(sp.category),
      'Uyumlu Seri': sp.compatibleModels,
      'Raf Konumu': sp.binLocation,
      Stok: sp.stock,
      'Min Stok': sp.minStock,
      'Birim Fiyat (₺)': sp.unitPriceTry,
    })),
    usedNames,
    { title: 'DAF Yedek Parça ve Filtre Deposu' }
  );

  // 12. Özel Kategoriler (Firmalar Rehberi hariç)
  (snapshot.customCategories || []).forEach((cat) => {
    if (cat.name.trim().toLocaleLowerCase('tr-TR').includes('firmalar rehberi')) return;
    if (!cat.rows || cat.rows.length === 0) return;
    appendStyledSheet(XLSX, wb, cat.name, cat.rows, usedNames, {
      title: cat.name,
    });
  });

  return wb;
}

export async function exportFullOperationsWorkbook(
  snapshot: DashboardSnapshot,
  _lang: Language = 'tr'
): Promise<void> {
  const XLSX = await loadStyledXlsx();
  const wb = buildFullOperationsWorkbook(XLSX, snapshot);
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ASAV-Operasyon-Raporu-${dateStamp}.xlsx`);
}

// ============================================================================
// Akıllı Excel Okuyucu (ASAV Banner & Toplam Satırlarını Atlar)
// ============================================================================

export function extractSmartSheetRows(
  XLSX: typeof XLSXType,
  ws: XLSXType.WorkSheet
): Record<string, unknown>[] {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: '',
    raw: false,
  });
  if (matrix.length === 0) return [];

  // Find actual header row (skip ASAV banner & subtitle rows if present)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(6, matrix.length); i++) {
    const row = matrix[i] || [];
    const nonEmpty = row.map((c) => String(c ?? '').trim()).filter(Boolean);
    const first = nonEmpty[0] || '';
    if (
      first.startsWith('ADA SAKARYA AĞIR VASITA') ||
      first.startsWith('Rapor Tarihi:') ||
      first.startsWith('Şablon Talimatı:')
    ) {
      continue;
    }
    if (nonEmpty.length >= 2) {
      headerIdx = i;
      break;
    }
  }

  const headerRow = (matrix[headerIdx] || []).map((c, idx) => {
    const label = String(c ?? '').trim();
    return label || `Sütun ${idx + 1}`;
  });

  const out: Record<string, unknown>[] = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r] || [];
    const firstCell = String(rawRow[0] ?? '').trim().toLocaleUpperCase('tr-TR');
    if (firstCell === 'GENEL TOPLAM' || firstCell === 'TOPLAM') continue;

    const obj: Record<string, unknown> = {};
    let hasValue = false;
    headerRow.forEach((h, cIdx) => {
      const val = rawRow[cIdx] ?? '';
      if (String(val).trim() !== '') hasValue = true;
      obj[h] = val;
    });
    if (hasValue) out.push(obj);
  }

  return out;
}

export async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await loadStyledXlsx();
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  return extractSmartSheetRows(XLSX, wb.Sheets[firstSheet]);
}
