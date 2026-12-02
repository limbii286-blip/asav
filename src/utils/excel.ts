import type * as XLSXType from 'xlsx';
import { DashboardSnapshot, Language } from '../types';

function fitColumnWidths(rows: Record<string, unknown>[]): XLSXType.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = rows.reduce((acc, row) => {
      const val = row[key] == null ? '' : String(row[key]);
      return Math.max(acc, val.length);
    }, key.length);
    return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
  });
}

function appendSheet(
  XLSX: typeof XLSXType,
  wb: XLSXType.WorkBook,
  sheetName: string,
  rows: Record<string, unknown>[]
): void {
  const safeRows = rows.length > 0 ? rows : [{ Bilgi: '-' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  ws['!cols'] = fitColumnWidths(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
}

export async function exportSheetToExcel(
  sheetName: string,
  fileName: string,
  rows: Record<string, unknown>[]
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  appendSheet(XLSX, wb, sheetName, rows);
  XLSX.writeFile(wb, fileName);
}

export async function exportFullOperationsWorkbook(
  snapshot: DashboardSnapshot,
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const dateStamp = new Date().toISOString().slice(0, 10);

  const pendingReceivables = snapshot.payments
    .filter((p) => p.direction === 'receivable' && p.status !== 'paid')
    .reduce((a, b) => a + b.amountTry, 0);
  const pendingPayables = snapshot.payments
    .filter((p) => p.direction === 'payable' && p.status !== 'paid')
    .reduce((a, b) => a + b.amountTry, 0);

  // 1. Executive Summary
  appendSheet(XLSX, wb, lang === 'tr' ? 'Yönetici Özeti' : 'Executive Summary', [
    {
      Alan: lang === 'tr' ? 'Şirket' : 'Company',
      Değer: snapshot.companyProfile.legalName,
    },
    {
      Alan: lang === 'tr' ? 'Yetkili Yönetici' : 'Authorized Manager',
      Değer: `${snapshot.companyProfile.managerName} (${
        lang === 'tr'
          ? snapshot.companyProfile.managerRoleTr
          : snapshot.companyProfile.managerRoleEn
      })`,
    },
    {
      Alan: lang === 'tr' ? 'Merkez Hub' : 'Central Hub',
      Değer: snapshot.companyProfile.hubAddress,
    },
    {
      Alan: lang === 'tr' ? 'Rapor Tarihi' : 'Report Date',
      Değer: new Date().toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US'),
    },
    {
      Alan: lang === 'tr' ? 'Aktif Sefer Sayısı' : 'Active Shipments',
      Değer: snapshot.shipments.filter((s) => s.status !== 'delivered').length,
    },
    {
      Alan: lang === 'tr' ? 'Kayıtlı Filo Araçları' : 'Fleet Vehicles',
      Değer: snapshot.vehicles.length,
    },
    {
      Alan: lang === 'tr' ? 'Bekleyen Navlun Alacağı (₺)' : 'Pending Receivables (TRY)',
      Değer: pendingReceivables,
    },
    {
      Alan: lang === 'tr' ? 'Bekleyen Borç / Gider (₺)' : 'Pending Payables (TRY)',
      Değer: pendingPayables,
    },
  ]);

  // 2. Shipments
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'Seferler' : 'Shipments',
    snapshot.shipments.map((s) => ({
      'Sefer No': s.id,
      Plaka: s.plate,
      Model: s.tractorModel,
      Şoför: s.driverName,
      Çıkış: s.origin,
      Varış: s.destination,
      Yük: s.cargo,
      'Tonaj (t)': s.weightTons,
      'İlerleme (%)': s.progressPct,
      'Navlun (₺)': s.freightAmountTry,
      Durum: s.status,
      'Tahmini Varış': s.eta,
      Not: s.notes,
    }))
  );

  // 3. Fleet & Trio Telemetry
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'Filo ve Trio Takip' : 'Fleet & Trio GPS',
    snapshot.vehicles.map((v) => ({
      Plaka: v.plate,
      Dorse: v.trailerPlate,
      Model: v.model,
      Yıl: v.year,
      Şoför: v.driverName,
      Durum: v.status,
      'Kilometre': v.odometerKm,
      'Sonraki Bakım (km)': v.nextServiceKm,
      'Ort. Yakıt (L/100km)': v.fuelAvgL100,
      'Hız (km/sa)': v.speedKmh ?? 0,
      Kontak: v.ignition ?? 'idle',
      'Yakıt Seviyesi (%)': v.fuelLevelPct ?? 75,
      Enlem: v.lat ?? '',
      Boylam: v.lng ?? '',
      'Güncel Konum': v.currentLocation,
      Güzergâh: v.assignedRoute,
    }))
  );

  // 4. Payments
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'Ödemeler' : 'Payments',
    snapshot.payments.map((p) => ({
      'Belge No': p.invoiceNo,
      Cari: p.counterparty,
      Kategori: p.category,
      Yön: p.direction === 'receivable' ? 'Alacak (+)' : 'Ödeme (-)',
      Vade: p.dueDate,
      'Tutar (₺)': p.amountTry,
      Durum: p.status,
    }))
  );

  // 5. Personnel
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'Personel' : 'Personnel',
    snapshot.personnel.map((p) => ({
      'Ad Soyad': p.name,
      Görev: p.role,
      Telefon: p.phone,
      'Zimmetli Araç': p.assignedPlate,
      Durum: p.status,
      'Takograf (sa)': `${p.weeklyDriveHours}/${p.maxDriveHours}`,
      SRC: p.srcExpiry,
      Psikoteknik: p.psikoteknikExpiry,
    }))
  );

  // 6. Compliance
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'Sigorta ve Muayene' : 'Insurance & Inspection',
    snapshot.compliance.map((c) => ({
      Plaka: c.plate,
      Model: c.vehicleModel,
      'Evrak Türü': c.type,
      Kurum: c.provider,
      'Poliçe No': c.policyNo,
      'Bitiş Tarihi': c.expiryDate,
      'Kalan Gün': c.daysRemaining,
      'Tutar (₺)': c.annualCostTry,
      'Yenileme Planlı': c.renewalScheduled ? 'Evet' : 'Hayır',
    }))
  );

  // 7. Tax & SGK
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'SSK ve Maliye' : 'SGK & Tax',
    snapshot.taxSgk.map((t) => ({
      Kod: t.code,
      Açıklama: lang === 'tr' ? t.titleTr : t.titleEn,
      Dönem: t.period,
      Vade: t.dueDate,
      'Kalan Gün': t.daysRemaining,
      'Tutar (₺)': t.amountTry,
      Durum: t.status,
    }))
  );

  // 8. DAF Spare Parts
  appendSheet(
    XLSX,
    wb,
    lang === 'tr' ? 'DAF Yedek Parça' : 'DAF Spare Parts',
    snapshot.parts.map((sp) => ({
      'DAF Kodu': sp.sku,
      'Parça Adı': lang === 'tr' ? sp.nameTr : sp.nameEn,
      Kategori: sp.category,
      'Uyumlu Seri': sp.compatibleModels,
      Raf: sp.binLocation,
      Stok: sp.stock,
      'Min Stok': sp.minStock,
      'Birim Fiyat (₺)': sp.unitPriceTry,
    }))
  );

  XLSX.writeFile(wb, `ASAV-Operasyon-Raporu-${dateStamp}.xlsx`);
}

export async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
    defval: '',
  });
}
