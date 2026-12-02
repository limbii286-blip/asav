import fs from 'node:fs';
import path from 'node:path';
import { Database } from 'bun:sqlite';
import {
  CompanyProfile,
  ComplianceItem,
  DashboardSnapshot,
  DispatchScheduleItem,
  MonthlyPerfPoint,
  OperationalAlert,
  PartRequest,
  PartRequestStatus,
  PaymentItem,
  Personnel,
  RouteCorridor,
  Shipment,
  ShipmentStatus,
  SparePart,
  TaxSgkItem,
  Vehicle,
} from '../src/types';

let companyProfile: CompanyProfile = {
  legalName: 'Ada Sakarya Ağır Vasıta A.Ş.',
  taxOfficeId: 'Ali Fuat Cebesoy · 0080492114',
  hubAddress: 'Erenler D-100 Yan Yol, Sakarya',
  transportLicense: 'C2 Uluslararası · K1 Yurt İçi',
  managerName: 'Selinay Bak',
  managerRoleTr: 'Genel Müdür',
  managerRoleEn: 'General Manager',
  accessRoles: [
    { role: 'Genel Müdür', access: 'Tüm Modüller (Tam Yetki)' },
    { role: 'Sevkiyat Planlama (ÜDY-3)', access: 'Nakliye, Personel, Sigorta-Muayene' },
    { role: 'Mali Müşavir / Muhasebe', access: 'Ödemeler, SSK-Maliye' },
    { role: 'DAF Atölye Şefi', access: 'DAF Parça, Araç Bakım Durumu' },
  ],
};

let warningDaysThreshold = 15;

let shipments: Shipment[] = [
  {
    id: 'YK-2026-0891',
    plate: '54 ASV 041',
    tractorModel: 'DAF XG 480 FT',
    driverName: 'Hasan Demir',
    origin: 'Sakarya',
    destination: 'İstanbul Ambarlı',
    cargo: 'Otomotiv Şasi Parçaları',
    weightTons: 21.4,
    progressPct: 78,
    eta: '02.12 · 16:40',
    departureTime: '02.12 · 11:15',
    status: 'in_transit',
    distanceKm: 162,
    freightAmountTry: 24500,
    notes: 'Tırsan tenteli dorse, rampa 4 ön bildirim yapıldı.',
  },
  {
    id: 'YK-2026-0892',
    plate: '54 ASV 108',
    tractorModel: 'DAF XF 480 FT',
    driverName: 'İbrahim Kaya',
    origin: 'Gebze',
    destination: 'Münih (DE)',
    cargo: 'Endüstriyel Otomasyon',
    weightTons: 18.8,
    progressPct: 44,
    eta: '04.12 · 09:00',
    departureTime: '01.12 · 19:00',
    status: 'customs',
    distanceKm: 1890,
    freightAmountTry: 148000,
    notes: 'Kapıkule sınır kapısı ihracat tescil sırası (beklenen çıkış +2 saat).',
  },
  {
    id: 'YK-2026-0893',
    plate: '54 ASV 023',
    tractorModel: 'DAF XG+ 530 FT',
    driverName: 'Mustafa Çelik',
    origin: 'Adapazarı',
    destination: 'Ankara Sincan',
    cargo: 'Çelik Konstrüksiyon Profil',
    weightTons: 23.6,
    progressPct: 62,
    eta: '02.12 · 18:15',
    departureTime: '02.12 · 10:30',
    status: 'in_transit',
    distanceKm: 315,
    freightAmountTry: 36200,
    notes: 'Bolu Tüneli geçişi tamamlandı, seyir normal.',
  },
  {
    id: 'YK-2026-0894',
    plate: '54 ASV 215',
    tractorModel: 'DAF XF 480 FT',
    driverName: 'Osman Aydın',
    origin: 'İzmit',
    destination: 'Mersin Liman',
    cargo: 'Kimyasal Hammadde (ADR)',
    weightTons: 20.1,
    progressPct: 86,
    eta: '02.12 · 15:20',
    departureTime: '01.12 · 22:00',
    status: 'in_transit',
    distanceKm: 845,
    freightAmountTry: 64500,
    notes: 'Pozantı geçişi tamamlandı, liman kapı randevusu onaylı.',
  },
  {
    id: 'YK-2026-0895',
    plate: '54 ASV 067',
    tractorModel: 'DAF CF 450 FT',
    driverName: 'Kemal Şahin',
    origin: 'Bursa',
    destination: 'Sofya (BG)',
    cargo: 'Tekstil & İplik Palet',
    weightTons: 16.5,
    progressPct: 35,
    eta: '03.12 · 11:30',
    departureTime: '02.12 · 07:45',
    status: 'delayed',
    distanceKm: 640,
    freightAmountTry: 78000,
    notes: 'Hamzabeyli sınır yoğunluğu nedeniyle +3,5 saat gecikme öngörülüyor.',
  },
  {
    id: 'YK-2026-0896',
    plate: '54 ASV 119',
    tractorModel: 'DAF XG 480 FT',
    driverName: 'Serkan Yıldız',
    origin: 'Sakarya',
    destination: 'İzmir Aliağa',
    cargo: 'Paletli Beyaz Eşya',
    weightTons: 19.2,
    progressPct: 14,
    eta: '03.12 · 08:00',
    departureTime: '02.12 · 13:30',
    status: 'loading',
    distanceKm: 470,
    freightAmountTry: 49800,
    notes: 'Arifiye Lojistik Merkezi Rampa 2 yükleme devam ediyor.',
  },
  {
    id: 'YK-2026-0897',
    plate: '54 ASV 088',
    tractorModel: 'DAF XF 480 FT',
    driverName: 'Ramazan Koç',
    origin: 'Eskişehir',
    destination: 'Sakarya Merkez',
    cargo: 'Geri Dönüş Boş Palet & Kasa',
    weightTons: 9.4,
    progressPct: 100,
    eta: '02.12 · 12:10',
    departureTime: '02.12 · 08:20',
    status: 'delivered',
    distanceKm: 195,
    freightAmountTry: 19400,
    notes: 'Teslimat irsaliyesi onaylandı, araç garaja giriş yaptı.',
  },
  {
    id: 'YK-2026-0898',
    plate: '54 ASV 304',
    tractorModel: 'DAF XG 480 FT',
    driverName: 'Yusuf Arslan',
    origin: 'Kocaeli Dilovası',
    destination: 'Bükreş (RO)',
    cargo: 'Makine Ekipmanları',
    weightTons: 22.0,
    progressPct: 58,
    eta: '03.12 · 17:00',
    departureTime: '01.12 · 14:00',
    status: 'in_transit',
    distanceKm: 790,
    freightAmountTry: 92000,
    notes: 'Bulgaristan transit geçişi sorunsuz ilerliyor.',
  },
];

let vehicles: Vehicle[] = [
  {
    id: 'V-01',
    plate: '54 ASV 041',
    trailerPlate: '54 DR 410',
    model: 'DAF XG 480 FT',
    year: 2024,
    status: 'on_road',
    driverName: 'Hasan Demir',
    odometerKm: 142850,
    nextServiceKm: 150000,
    fuelAvgL100: 28.4,
    currentLocation: 'TEM Kurtköy Mevkii',
    assignedRoute: 'Sakarya → İstanbul Ambarlı',
  },
  {
    id: 'V-02',
    plate: '54 ASV 108',
    trailerPlate: '54 DR 108',
    model: 'DAF XF 480 FT',
    year: 2023,
    status: 'on_road',
    driverName: 'İbrahim Kaya',
    odometerKm: 238400,
    nextServiceKm: 245000,
    fuelAvgL100: 29.8,
    currentLocation: 'Kapıkule Sınır Kapısı',
    assignedRoute: 'Gebze → Münih (DE)',
  },
  {
    id: 'V-03',
    plate: '54 ASV 023',
    trailerPlate: '54 DR 230',
    model: 'DAF XG+ 530 FT',
    year: 2025,
    status: 'on_road',
    driverName: 'Mustafa Çelik',
    odometerKm: 84120,
    nextServiceKm: 100000,
    fuelAvgL100: 29.1,
    currentLocation: 'Gerede Otoyolu',
    assignedRoute: 'Adapazarı → Ankara Sincan',
  },
  {
    id: 'V-04',
    plate: '54 ASV 215',
    trailerPlate: '54 DR 215',
    model: 'DAF XF 480 FT',
    year: 2023,
    status: 'on_road',
    driverName: 'Osman Aydın',
    odometerKm: 264900,
    nextServiceKm: 270000,
    fuelAvgL100: 30.2,
    currentLocation: 'Tarsus Otoyolu',
    assignedRoute: 'İzmit → Mersin Liman',
  },
  {
    id: 'V-05',
    plate: '54 ASV 067',
    trailerPlate: '54 DR 670',
    model: 'DAF CF 450 FT',
    year: 2022,
    status: 'on_road',
    driverName: 'Kemal Şahin',
    odometerKm: 318750,
    nextServiceKm: 320000,
    fuelAvgL100: 30.9,
    currentLocation: 'Hamzabeyli Sınır',
    assignedRoute: 'Bursa → Sofya (BG)',
  },
  {
    id: 'V-06',
    plate: '54 ASV 119',
    trailerPlate: '54 DR 119',
    model: 'DAF XG 480 FT',
    year: 2024,
    status: 'loading',
    driverName: 'Serkan Yıldız',
    odometerKm: 112300,
    nextServiceKm: 120000,
    fuelAvgL100: 28.7,
    currentLocation: 'Arifiye Lojistik Rampa 2',
    assignedRoute: 'Sakarya → İzmir Aliağa',
  },
  {
    id: 'V-07',
    plate: '54 ASV 304',
    trailerPlate: '54 DR 304',
    model: 'DAF XG 480 FT',
    year: 2024,
    status: 'on_road',
    driverName: 'Yusuf Arslan',
    odometerKm: 156400,
    nextServiceKm: 165000,
    fuelAvgL100: 28.9,
    currentLocation: 'Veliko Tarnovo (BG)',
    assignedRoute: 'Dilovası → Bükreş (RO)',
  },
  {
    id: 'V-08',
    plate: '54 ASV 088',
    trailerPlate: '54 DR 880',
    model: 'DAF XF 480 FT',
    year: 2022,
    status: 'idle',
    driverName: 'Ramazan Koç',
    odometerKm: 294100,
    nextServiceKm: 310000,
    fuelAvgL100: 29.6,
    currentLocation: 'ASAV Sakarya Garaj',
    assignedRoute: '15:30 Gebze Yükleme Bekliyor',
  },
  {
    id: 'V-09',
    plate: '54 ASV 172',
    trailerPlate: '54 DR 172',
    model: 'DAF XF 480 FT',
    year: 2021,
    status: 'maintenance',
    driverName: 'Ahmet Karaca',
    odometerKm: 412500,
    nextServiceKm: 412500,
    fuelAvgL100: 31.4,
    currentLocation: 'ASAV DAF Atölye Kanal 1',
    assignedRoute: 'Periyodik Bakım & Fren Disk Değişimi',
  },
  {
    id: 'V-10',
    plate: '54 ASV 250',
    trailerPlate: '54 DR 250',
    model: 'DAF CF 450 FT',
    year: 2021,
    status: 'maintenance',
    driverName: 'Erdem Polat',
    odometerKm: 389200,
    nextServiceKm: 390000,
    fuelAvgL100: 30.8,
    currentLocation: 'ASAV DAF Atölye Kanal 2',
    assignedRoute: '60.000 km Filtre & AdBlue Sensör Bakımı',
  },
];

let personnel: Personnel[] = [
  {
    id: 'P-01',
    name: 'Hasan Demir',
    role: 'driver',
    phone: '+90 532 411 08 54',
    assignedPlate: '54 ASV 041',
    status: 'on_trip',
    srcExpiry: '14.08.2027',
    psikoteknikExpiry: '22.05.2027',
    weeklyDriveHours: 38,
    maxDriveHours: 56,
    rating: 4.9,
  },
  {
    id: 'P-02',
    name: 'İbrahim Kaya',
    role: 'driver',
    phone: '+90 533 624 19 10',
    assignedPlate: '54 ASV 108',
    status: 'on_trip',
    srcExpiry: '03.11.2027',
    psikoteknikExpiry: '18.01.2027',
    weeklyDriveHours: 46,
    maxDriveHours: 56,
    rating: 4.8,
  },
  {
    id: 'P-03',
    name: 'Mustafa Çelik',
    role: 'driver',
    phone: '+90 542 308 77 41',
    assignedPlate: '54 ASV 023',
    status: 'on_trip',
    srcExpiry: '28.02.2027',
    psikoteknikExpiry: '11.09.2027',
    weeklyDriveHours: 31,
    maxDriveHours: 56,
    rating: 4.9,
  },
  {
    id: 'P-04',
    name: 'Osman Aydın',
    role: 'driver',
    phone: '+90 535 712 44 09',
    assignedPlate: '54 ASV 215',
    status: 'on_trip',
    srcExpiry: '19.12.2026',
    psikoteknikExpiry: '04.04.2027',
    weeklyDriveHours: 49,
    maxDriveHours: 56,
    rating: 4.7,
  },
  {
    id: 'P-05',
    name: 'Kemal Şahin',
    role: 'driver',
    phone: '+90 536 889 23 54',
    assignedPlate: '54 ASV 067',
    status: 'on_trip',
    srcExpiry: '12.06.2027',
    psikoteknikExpiry: '30.07.2027',
    weeklyDriveHours: 42,
    maxDriveHours: 56,
    rating: 4.8,
  },
  {
    id: 'P-06',
    name: 'Ramazan Koç',
    role: 'driver',
    phone: '+90 541 215 60 88',
    assignedPlate: '54 ASV 088',
    status: 'available',
    srcExpiry: '09.09.2027',
    psikoteknikExpiry: '15.03.2027',
    weeklyDriveHours: 24,
    maxDriveHours: 56,
    rating: 4.8,
  },
  {
    id: 'P-07',
    name: 'Ahmet Karaca',
    role: 'driver',
    phone: '+90 537 501 12 72',
    assignedPlate: '54 ASV 172',
    status: 'resting',
    srcExpiry: '21.04.2027',
    psikoteknikExpiry: '08.12.2026',
    weeklyDriveHours: 52,
    maxDriveHours: 56,
    rating: 4.6,
  },
  {
    id: 'P-08',
    name: 'Selim Ustaoğlu',
    role: 'mechanic',
    phone: '+90 532 940 31 15',
    assignedPlate: 'Atölye Kanal 1-2',
    status: 'available',
    srcExpiry: 'DAF Master Tech',
    psikoteknikExpiry: 'MYK Seviye 5',
    weeklyDriveHours: 36,
    maxDriveHours: 45,
    rating: 5.0,
  },
  {
    id: 'P-09',
    name: 'Volkan Taş',
    role: 'mechanic',
    phone: '+90 534 118 90 22',
    assignedPlate: 'Atölye Fren & Diag.',
    status: 'available',
    srcExpiry: 'DAF Diagnostik',
    psikoteknikExpiry: 'MYK Seviye 4',
    weeklyDriveHours: 34,
    maxDriveHours: 45,
    rating: 4.8,
  },
  {
    id: 'P-10',
    name: 'Ebru Aksoy',
    role: 'operations',
    phone: '+90 532 204 55 10',
    assignedPlate: 'Sevkiyat Planlama',
    status: 'available',
    srcExpiry: 'ÜDY-3 Belgeli',
    psikoteknikExpiry: 'Gümrük Operasyon',
    weeklyDriveHours: 38,
    maxDriveHours: 45,
    rating: 4.9,
  },
];

let payments: PaymentItem[] = [
  {
    id: 'PAY-01',
    invoiceNo: 'FT-2026-4412',
    counterparty: 'Toyota Boshoku Türkiye',
    category: 'freight_income',
    direction: 'receivable',
    dueDate: '05.12.2026',
    amountTry: 184500,
    status: 'pending',
  },
  {
    id: 'PAY-02',
    invoiceNo: 'FT-2026-4398',
    counterparty: 'Oyak Renault Lojistik',
    category: 'freight_income',
    direction: 'receivable',
    dueDate: '01.12.2026',
    amountTry: 234000,
    status: 'overdue',
  },
  {
    id: 'PAY-03',
    invoiceNo: 'FT-2026-4385',
    counterparty: 'Federal-Mogul İzmit',
    category: 'freight_income',
    direction: 'receivable',
    dueDate: '28.11.2026',
    amountTry: 162800,
    status: 'paid',
  },
  {
    id: 'PAY-04',
    invoiceNo: 'OPET-2026-991',
    counterparty: 'Opet Filo Akaryakıt A.Ş.',
    category: 'fuel',
    direction: 'payable',
    dueDate: '06.12.2026',
    amountTry: 286400,
    status: 'pending',
  },
  {
    id: 'PAY-05',
    invoiceNo: 'DAF-TR-2026-312',
    counterparty: 'DAF Trucks Türkiye Yedek Parça',
    category: 'parts_supply',
    direction: 'payable',
    dueDate: '04.12.2026',
    amountTry: 94200,
    status: 'pending',
  },
  {
    id: 'PAY-06',
    invoiceNo: 'HGS-2026-11',
    counterparty: 'KGM / Kuzey Marmara Otoyolu',
    category: 'toll_hgs',
    direction: 'payable',
    dueDate: '30.11.2026',
    amountTry: 47800,
    status: 'paid',
  },
  {
    id: 'PAY-07',
    invoiceNo: 'FT-2026-4405',
    counterparty: 'BSH Ev Aletleri Çerkezköy',
    category: 'freight_income',
    direction: 'receivable',
    dueDate: '29.11.2026',
    amountTry: 312000,
    status: 'paid',
  },
  {
    id: 'PAY-08',
    invoiceNo: 'SRV-2026-119',
    counterparty: 'Sakarya Ağır Vasıta Lastik A.Ş.',
    category: 'maintenance',
    direction: 'payable',
    dueDate: '01.12.2026',
    amountTry: 68500,
    status: 'overdue',
  },
];

let compliance: ComplianceItem[] = [
  {
    id: 'CMP-01',
    plate: '54 ASV 067',
    vehicleModel: 'DAF CF 450 FT',
    type: 'tuvturk',
    provider: 'TÜVTÜRK Erenler İst.',
    policyNo: 'TVT-54-2025-8812',
    expiryDate: '07.12.2026',
    daysRemaining: 5,
    annualCostTry: 3450,
    renewalScheduled: false,
  },
  {
    id: 'CMP-02',
    plate: '54 ASV 108',
    vehicleModel: 'DAF XF 480 FT',
    type: 'kasko',
    provider: 'Allianz Filo Sigorta',
    policyNo: 'ALZ-8841209-TR',
    expiryDate: '11.12.2026',
    daysRemaining: 9,
    annualCostTry: 86500,
    renewalScheduled: false,
  },
  {
    id: 'CMP-03',
    plate: '54 ASV 172',
    vehicleModel: 'DAF XF 480 FT',
    type: 'egzoz',
    provider: 'TÜVTÜRK Sakarya',
    policyNo: 'EGZ-54-90412',
    expiryDate: '14.12.2026',
    daysRemaining: 12,
    annualCostTry: 620,
    renewalScheduled: true,
  },
  {
    id: 'CMP-04',
    plate: '54 ASV 215',
    vehicleModel: 'DAF XF 480 FT',
    type: 'cmr',
    provider: 'AXA Uluslararası Taşıma',
    policyNo: 'AXA-CMR-2026-41',
    expiryDate: '16.12.2026',
    daysRemaining: 14,
    annualCostTry: 24800,
    renewalScheduled: false,
  },
  {
    id: 'CMP-05',
    plate: '54 ASV 041',
    vehicleModel: 'DAF XG 480 FT',
    type: 'trafik',
    provider: 'Anadolu Sigorta',
    policyNo: 'AND-TRF-772104',
    expiryDate: '29.12.2026',
    daysRemaining: 27,
    annualCostTry: 19400,
    renewalScheduled: false,
  },
  {
    id: 'CMP-06',
    plate: '54 ASV 023',
    vehicleModel: 'DAF XG+ 530 FT',
    type: 'kasko',
    provider: 'Allianz Filo Sigorta',
    policyNo: 'ALZ-8841990-TR',
    expiryDate: '18.02.2027',
    daysRemaining: 78,
    annualCostTry: 94200,
    renewalScheduled: false,
  },
  {
    id: 'CMP-07',
    plate: '54 ASV 304',
    vehicleModel: 'DAF XG 480 FT',
    type: 'tuvturk',
    provider: 'TÜVTÜRK Erenler İst.',
    policyNo: 'TVT-54-2026-1094',
    expiryDate: '09.03.2027',
    daysRemaining: 97,
    annualCostTry: 3450,
    renewalScheduled: false,
  },
  {
    id: 'CMP-08',
    plate: '54 ASV 119',
    vehicleModel: 'DAF XG 480 FT',
    type: 'cmr',
    provider: 'AXA Uluslararası Taşıma',
    policyNo: 'AXA-CMR-2026-88',
    expiryDate: '22.04.2027',
    daysRemaining: 141,
    annualCostTry: 24800,
    renewalScheduled: false,
  },
];

let taxSgk: TaxSgkItem[] = [
  {
    id: 'TAX-01',
    code: 'SGK-4A-KASIM',
    titleTr: 'SGK 4A Personel Prim Bildirgesi (34 Çalışan)',
    titleEn: 'SGK 4A Monthly Social Security Premiums (34 Staff)',
    category: 'sgk',
    period: 'Kasım 2026',
    dueDate: '26.12.2026',
    daysRemaining: 24,
    amountTry: 318400,
    status: 'approved',
  },
  {
    id: 'TAX-02',
    code: 'MUHSGK-1126',
    titleTr: 'Muhtasar ve Prim Hizmet Beyannamesi',
    titleEn: 'Withholding & Premium Service Declaration',
    category: 'muhtasar',
    period: 'Kasım 2026',
    dueDate: '26.12.2026',
    daysRemaining: 24,
    amountTry: 112600,
    status: 'preparing',
  },
  {
    id: 'TAX-03',
    code: 'KDV-1-1126',
    titleTr: 'KDV-1 Beyannamesi (Navlun & Parça Mahsubu)',
    titleEn: 'VAT-1 Return (Freight & Spare Parts Offset)',
    category: 'kdv',
    period: 'Kasım 2026',
    dueDate: '28.12.2026',
    daysRemaining: 26,
    amountTry: 146900,
    status: 'preparing',
  },
  {
    id: 'TAX-04',
    code: 'MTV-2026-T2',
    titleTr: '22 Adet Çekici & Dorse 2. Taksit Farkı',
    titleEn: 'Fleet Motor Vehicle Tax (MTV) Adjustment',
    category: 'mtv',
    period: '2026 / 2. Dönem',
    dueDate: '04.12.2026',
    daysRemaining: 2,
    amountTry: 64200,
    status: 'approved',
  },
  {
    id: 'TAX-05',
    code: 'GECICI-Q3',
    titleTr: 'Kurumlar Geçici Vergi (3. Çeyrek)',
    titleEn: 'Corporate Provisional Tax (Q3)',
    category: 'gecici',
    period: '2026 / Q3',
    dueDate: '17.11.2026',
    daysRemaining: -15,
    amountTry: 215000,
    status: 'paid',
  },
  {
    id: 'TAX-06',
    code: 'SGK-4A-EKIM',
    titleTr: 'SGK 4A Personel Prim Ödemesi',
    titleEn: 'SGK 4A Monthly Premium Payment',
    category: 'sgk',
    period: 'Ekim 2026',
    dueDate: '26.11.2026',
    daysRemaining: -6,
    amountTry: 312900,
    status: 'paid',
  },
];

let parts: SparePart[] = [
  {
    id: 'SP-01',
    sku: 'DAF-1948921',
    nameTr: 'Motor Yağ Filtresi (PACCAR MX-13)',
    nameEn: 'Engine Oil Filter Kit (PACCAR MX-13)',
    category: 'filter',
    compatibleModels: 'DAF XG / XF / CF Euro 6',
    stock: 18,
    minStock: 10,
    unitPriceTry: 2450,
    binLocation: 'A-01-02',
    lastRestocked: '24.11.2026',
  },
  {
    id: 'SP-02',
    sku: 'DAF-2120840',
    nameTr: 'Yakıt Su Ayırıcı Ana Filtre Kartuşu',
    nameEn: 'Primary Fuel Water Separator Cartridge',
    category: 'filter',
    compatibleModels: 'DAF XG / XF 480-530',
    stock: 4,
    minStock: 8,
    unitPriceTry: 3180,
    binLocation: 'A-01-05',
    lastRestocked: '12.11.2026',
  },
  {
    id: 'SP-03',
    sku: 'DAF-2160224',
    nameTr: 'Ağır Hizmet Hava Filtresi Elemanı',
    nameEn: 'Heavy-Duty Air Intake Filter Element',
    category: 'filter',
    compatibleModels: 'DAF XG / XF / CF',
    stock: 11,
    minStock: 6,
    unitPriceTry: 4600,
    binLocation: 'A-02-01',
    lastRestocked: '20.11.2026',
  },
  {
    id: 'SP-04',
    sku: 'DAF-1878042',
    nameTr: 'AdBlue / SCR Dozaj Filtre Kiti',
    nameEn: 'AdBlue / SCR Dosing Filter Kit',
    category: 'filter',
    compatibleModels: 'DAF Euro 6 MX-11 / MX-13',
    stock: 3,
    minStock: 6,
    unitPriceTry: 2890,
    binLocation: 'A-02-04',
    lastRestocked: '04.11.2026',
  },
  {
    id: 'SP-05',
    sku: 'DAF-1922614',
    nameTr: 'Kabin Polen & Aktif Karbon Filtresi',
    nameEn: 'Cabin Pollen & Activated Carbon Filter',
    category: 'filter',
    compatibleModels: 'DAF XG / XG+ / XF',
    stock: 14,
    minStock: 6,
    unitPriceTry: 1650,
    binLocation: 'A-03-01',
    lastRestocked: '26.11.2026',
  },
  {
    id: 'SP-06',
    sku: 'DAF-1844290',
    nameTr: 'Krank Karter Havalandırma Filtresi',
    nameEn: 'Crankcase Breather Module Filter',
    category: 'filter',
    compatibleModels: 'PACCAR MX-13',
    stock: 7,
    minStock: 5,
    unitPriceTry: 5400,
    binLocation: 'A-03-03',
    lastRestocked: '18.11.2026',
  },
  {
    id: 'SP-07',
    sku: 'DAF-1988412',
    nameTr: 'Ön Aks Havalandırmalı Fren Diski (430mm)',
    nameEn: 'Front Axle Vented Brake Rotor (430mm)',
    category: 'brake',
    compatibleModels: 'DAF XG / XF / CF',
    stock: 4,
    minStock: 6,
    unitPriceTry: 9850,
    binLocation: 'B-01-01',
    lastRestocked: '10.11.2026',
  },
  {
    id: 'SP-08',
    sku: 'DAF-2019440',
    nameTr: 'Ağır Vasıta Ön/Arka Fren Balata Takımı',
    nameEn: 'Heavy-Duty Front/Rear Brake Pad Set',
    category: 'brake',
    compatibleModels: 'DAF XG / XF / CF (Knorr-Bremse)',
    stock: 12,
    minStock: 6,
    unitPriceTry: 6400,
    binLocation: 'B-01-03',
    lastRestocked: '25.11.2026',
  },
  {
    id: 'SP-09',
    sku: 'DAF-1955310',
    nameTr: 'V-Kayışı & Gergi Rulmanı Seti',
    nameEn: 'Poly-V Belt & Tensioner Pulley Kit',
    category: 'engine',
    compatibleModels: 'PACCAR MX-13 Euro 6',
    stock: 5,
    minStock: 4,
    unitPriceTry: 7200,
    binLocation: 'C-02-02',
    lastRestocked: '19.11.2026',
  },
  {
    id: 'SP-10',
    sku: 'DAF-2041198',
    nameTr: 'NOx Egzoz Emisyon Sensörü (Çıkış)',
    nameEn: 'Exhaust NOx Sensor (Outlet)',
    category: 'engine',
    compatibleModels: 'DAF XG / XF Euro 6',
    stock: 2,
    minStock: 4,
    unitPriceTry: 14900,
    binLocation: 'C-04-01',
    lastRestocked: '02.11.2026',
  },
  {
    id: 'SP-11',
    sku: 'DAF-1892305',
    nameTr: 'Arka Aks Körük / Hava Süspansiyon Yastığı',
    nameEn: 'Rear Axle Air Suspension Bellows',
    category: 'drivetrain',
    compatibleModels: 'DAF XF / XG 4x2',
    stock: 9,
    minStock: 4,
    unitPriceTry: 5100,
    binLocation: 'D-01-04',
    lastRestocked: '22.11.2026',
  },
  {
    id: 'SP-12',
    sku: 'DAF-2104882',
    nameTr: 'ZF TraXon Debriyaj Baskı & Balata Kiti',
    nameEn: 'ZF TraXon Clutch Pressure & Disc Kit',
    category: 'drivetrain',
    compatibleModels: 'DAF XG / XF TraXon 12-Speed',
    stock: 3,
    minStock: 2,
    unitPriceTry: 28400,
    binLocation: 'D-03-02',
    lastRestocked: '15.11.2026',
  },
];

let partRequests: PartRequest[] = [
  {
    id: 'PR-01',
    ticketNo: 'AT-2026-309',
    plate: '54 ASV 172',
    partSku: 'DAF-1988412',
    partNameTr: 'Ön Aks Havalandırmalı Fren Diski (430mm)',
    partNameEn: 'Front Axle Vented Brake Rotor (430mm)',
    qty: 2,
    mechanic: 'Selim Ustaoğlu',
    requestDate: '02.12.2026 · 09:15',
    status: 'installing',
  },
  {
    id: 'PR-02',
    ticketNo: 'AT-2026-310',
    plate: '54 ASV 250',
    partSku: 'DAF-1948921',
    partNameTr: 'Motor Yağ Filtresi (PACCAR MX-13)',
    partNameEn: 'Engine Oil Filter Kit (PACCAR MX-13)',
    qty: 1,
    mechanic: 'Volkan Taş',
    requestDate: '02.12.2026 · 10:40',
    status: 'pending',
  },
  {
    id: 'PR-03',
    ticketNo: 'AT-2026-311',
    plate: '54 ASV 250',
    partSku: 'DAF-1878042',
    partNameTr: 'AdBlue / SCR Dozaj Filtre Kiti',
    partNameEn: 'AdBlue / SCR Dosing Filter Kit',
    qty: 1,
    mechanic: 'Volkan Taş',
    requestDate: '02.12.2026 · 10:45',
    status: 'pending',
  },
  {
    id: 'PR-04',
    ticketNo: 'AT-2026-306',
    plate: '54 ASV 088',
    partSku: 'DAF-2019440',
    partNameTr: 'Ağır Vasıta Ön/Arka Fren Balata Takımı',
    partNameEn: 'Heavy-Duty Front/Rear Brake Pad Set',
    qty: 1,
    mechanic: 'Selim Ustaoğlu',
    requestDate: '01.12.2026 · 16:20',
    status: 'completed',
  },
];

const alerts: OperationalAlert[] = [
  {
    id: 'AL-01',
    severity: 'critical',
    domain: 'Sigorta - Muayene',
    titleTr: '54 ASV 067 TÜVTÜRK Muayenesi 5 Gün Kaldı',
    titleEn: '54 ASV 067 TÜVTÜRK Inspection in 5 Days',
    detailTr: 'DAF CF 450 FT şu an Sofya seferinde; dönüşte Erenler randevusu alınmalı.',
    detailEn: 'DAF CF 450 FT currently on Sofia trip; book Erenler lane upon return.',
    timestamp: '18 dk önce',
    targetRoute: 'insurance',
  },
  {
    id: 'AL-02',
    severity: 'critical',
    domain: 'DAF Parça',
    titleTr: '3 DAF Parçada Kritik Minimum Stok Altı',
    titleEn: '3 DAF Parts Below Minimum Stock Threshold',
    detailTr: 'Yakıt su ayırıcı (4), AdBlue filtre (3) ve NOx sensörü (2) tedarik bekliyor.',
    detailEn: 'Fuel separator (4), AdBlue filter (3), and NOx sensor (2) need restock.',
    timestamp: '42 dk önce',
    targetRoute: 'parts-filters',
  },
  {
    id: 'AL-03',
    severity: 'warning',
    domain: 'Nakliye İşlemleri',
    titleTr: 'YK-2026-0895 Hamzabeyli Sınır Yoğunluğu',
    titleEn: 'YK-2026-0895 Hamzabeyli Border Queue Delay',
    detailTr: '54 ASV 067 Sofya yükünde +3,5 saat gümrük beklemesi raporlandı.',
    detailEn: '54 ASV 067 Sofia load reporting +3.5h customs queue delay.',
    timestamp: '1 sa önce',
    targetRoute: 'transport-shipments',
  },
  {
    id: 'AL-04',
    severity: 'warning',
    domain: 'SSK - Maliye',
    titleTr: 'Filo MTV 2. Taksit Farkı Son 2 Gün',
    titleEn: 'Fleet Motor Vehicle Tax (MTV) Due in 2 Days',
    detailTr: '₺64.200 tutarındaki ödeme onaylandı, banka talimatı bekliyor.',
    detailEn: '₺64,200 obligation approved and awaiting treasury wire release.',
    timestamp: '2 sa önce',
    targetRoute: 'tax-sgk',
  },
  {
    id: 'AL-05',
    severity: 'info',
    domain: 'Ödemeler',
    titleTr: 'Oyak Renault Lojistik Vadesi Geçen Alacak',
    titleEn: 'Oyak Renault Logistics Overdue Receivable',
    detailTr: 'FT-2026-4398 nolu ₺234.000 fatura 1 gündür tahsilat bekliyor.',
    detailEn: 'Invoice FT-2026-4398 (₺234,000) is 1 day past due.',
    timestamp: '3 sa önce',
    targetRoute: 'payments',
  },
];

const monthlyPerformance: MonthlyPerfPoint[] = [
  { monthTr: 'Tem', monthEn: 'Jul', revenueTryK: 1420, fuelCostTryK: 495, maintenanceCostTryK: 142, trips: 118 },
  { monthTr: 'Ağu', monthEn: 'Aug', revenueTryK: 1580, fuelCostTryK: 530, maintenanceCostTryK: 165, trips: 132 },
  { monthTr: 'Eyl', monthEn: 'Sep', revenueTryK: 1690, fuelCostTryK: 562, maintenanceCostTryK: 148, trips: 141 },
  { monthTr: 'Eki', monthEn: 'Oct', revenueTryK: 1740, fuelCostTryK: 580, maintenanceCostTryK: 192, trips: 146 },
  { monthTr: 'Kas', monthEn: 'Nov', revenueTryK: 1865, fuelCostTryK: 604, maintenanceCostTryK: 158, trips: 154 },
  { monthTr: 'Ara*', monthEn: 'Dec*', revenueTryK: 1920, fuelCostTryK: 590, maintenanceCostTryK: 134, trips: 159 },
];

const schedule: DispatchScheduleItem[] = [
  {
    id: 'DS-1',
    time: '08:20',
    plate: '54 ASV 088',
    route: 'Eskişehir → Sakarya',
    driver: 'Ramazan Koç',
    bay: 'İniş Rampa 1',
    status: 'departed',
  },
  {
    id: 'DS-2',
    time: '11:15',
    plate: '54 ASV 041',
    route: 'Sakarya → Ambarlı',
    driver: 'Hasan Demir',
    bay: 'Rampa 4',
    status: 'departed',
  },
  {
    id: 'DS-3',
    time: '13:30',
    plate: '54 ASV 119',
    route: 'Sakarya → İzmir Aliağa',
    driver: 'Serkan Yıldız',
    bay: 'Rampa 2',
    status: 'loading',
  },
  {
    id: 'DS-4',
    time: '15:30',
    plate: '54 ASV 088',
    route: 'Gebze → Bursa OSB',
    driver: 'Ramazan Koç',
    bay: 'Rampa 3',
    status: 'scheduled',
  },
  {
    id: 'DS-5',
    time: '18:00',
    plate: '54 ASV 215',
    route: 'Mersin → Gaziantep',
    driver: 'Osman Aydın',
    bay: 'Liman Kapı B',
    status: 'scheduled',
  },
];

const corridors: RouteCorridor[] = [
  {
    id: 'RC-1',
    name: 'Marmara Sanayi Hattı',
    origin: 'Sakarya',
    destination: 'İstanbul / Gebze',
    distanceKm: 162,
    avgTransitHours: 3.2,
    activeTrucks: 5,
    weeklyTrips: 42,
    onTimePct: 98.1,
    fromCoords: [425, 175],
    toCoords: [345, 162],
  },
  {
    id: 'RC-2',
    name: 'Orta Anadolu İhracat',
    origin: 'Sakarya',
    destination: 'Ankara Sincan',
    distanceKm: 315,
    avgTransitHours: 4.8,
    activeTrucks: 3,
    weeklyTrips: 24,
    onTimePct: 96.4,
    fromCoords: [425, 175],
    toCoords: [525, 205],
  },
  {
    id: 'RC-3',
    name: 'Ege Liman Koridoru',
    origin: 'Sakarya',
    destination: 'İzmir Aliağa',
    distanceKm: 470,
    avgTransitHours: 6.9,
    activeTrucks: 3,
    weeklyTrips: 19,
    onTimePct: 95.8,
    fromCoords: [425, 175],
    toCoords: [320, 268],
  },
  {
    id: 'RC-4',
    name: 'Akdeniz Konteyner Hattı',
    origin: 'İzmit / Sakarya',
    destination: 'Mersin Liman',
    distanceKm: 845,
    avgTransitHours: 11.5,
    activeTrucks: 2,
    weeklyTrips: 14,
    onTimePct: 94.2,
    fromCoords: [425, 175],
    toCoords: [565, 312],
  },
  {
    id: 'RC-5',
    name: 'Balkan & Orta Avrupa',
    origin: 'Sakarya / Gebze',
    destination: 'Sofya / Bükreş / Münih',
    distanceKm: 1890,
    avgTransitHours: 44.0,
    activeTrucks: 5,
    weeklyTrips: 11,
    onTimePct: 91.5,
    fromCoords: [425, 175],
    toCoords: [115, 78],
  },
];

let lastSavedAt = new Date().toISOString();

const STORAGE_DIR = path.resolve(import.meta.dir, 'storage');
fs.mkdirSync(STORAGE_DIR, { recursive: true });
const DB_PATH = path.join(STORAGE_DIR, 'asav.db');
const db = new Database(DB_PATH);

db.run(`
  CREATE TABLE IF NOT EXISTS portal_state (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`);

function persistState(): void {
  lastSavedAt = new Date().toISOString();
  const payload = JSON.stringify({
    lastSavedAt,
    companyProfile,
    warningDaysThreshold,
    shipments,
    vehicles,
    personnel,
    payments,
    compliance,
    taxSgk,
    parts,
    partRequests,
  });
  db.run(
    'INSERT OR REPLACE INTO portal_state (id, payload, updated_at) VALUES (?, ?, ?)',
    ['main', payload, lastSavedAt]
  );
}

// Hydrate from SQLite on boot if present
try {
  const row = db
    .query<{ payload: string }, [string]>('SELECT payload FROM portal_state WHERE id = ?')
    .get('main');
  if (row?.payload) {
    const parsed = JSON.parse(row.payload) as Partial<DashboardSnapshot>;
    if (parsed.companyProfile) companyProfile = parsed.companyProfile;
    if (typeof parsed.warningDaysThreshold === 'number') {
      warningDaysThreshold = parsed.warningDaysThreshold;
    }
    if (Array.isArray(parsed.shipments)) shipments = parsed.shipments;
    if (Array.isArray(parsed.vehicles)) vehicles = parsed.vehicles;
    if (Array.isArray(parsed.personnel)) personnel = parsed.personnel;
    if (Array.isArray(parsed.payments)) payments = parsed.payments;
    if (Array.isArray(parsed.compliance)) compliance = parsed.compliance;
    if (Array.isArray(parsed.taxSgk)) taxSgk = parsed.taxSgk;
    if (Array.isArray(parsed.parts)) parts = parsed.parts;
    if (Array.isArray(parsed.partRequests)) partRequests = parsed.partRequests;
    if (typeof parsed.lastSavedAt === 'string') lastSavedAt = parsed.lastSavedAt;
  } else {
    persistState();
  }
} catch {
  persistState();
}

export function getDashboardSnapshot(): DashboardSnapshot {
  return {
    lastSavedAt,
    companyProfile,
    warningDaysThreshold,
    shipments,
    vehicles,
    personnel,
    payments,
    compliance,
    taxSgk,
    parts,
    partRequests,
    alerts,
    monthlyPerformance,
    schedule,
    corridors,
  };
}

// --- Shipments CRUD ---
export function createShipment(payload: {
  plate: string;
  origin: string;
  destination: string;
  cargo: string;
  weightTons: number;
}): Shipment {
  const matchedVehicle = vehicles.find((v) => v.plate === payload.plate) || vehicles[0];
  const created: Shipment = {
    id: `YK-2026-0${899 + shipments.length}`,
    plate: matchedVehicle ? matchedVehicle.plate : payload.plate,
    tractorModel: matchedVehicle ? matchedVehicle.model : 'DAF XG 480 FT',
    driverName: matchedVehicle ? matchedVehicle.driverName : 'Hasan Demir',
    origin: String(payload.origin || 'Sakarya').slice(0, 80),
    destination: String(payload.destination || 'Bursa OSB').slice(0, 80),
    cargo: String(payload.cargo || 'Otomotiv Yedek Parça').slice(0, 120),
    weightTons: Number(payload.weightTons) || 18.5,
    progressPct: 10,
    eta: '03.12 · 09:30',
    departureTime: '02.12 · 14:00',
    status: 'loading',
    distanceKm: 240,
    freightAmountTry: 28500,
    notes: 'Operasyon panelinden yeni planlandı.',
  };
  shipments = [created, ...shipments];
  persistState();
  return created;
}

export function updateShipment(id: string, patch: Partial<Shipment>): Shipment | null {
  let updated: Shipment | null = null;
  shipments = shipments.map((s) => {
    if (s.id !== id) return s;
    updated = { ...s, ...patch, id: s.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function updateShipmentStatus(id: string, status: ShipmentStatus): Shipment | null {
  return updateShipment(id, {
    status,
    progressPct: status === 'delivered' ? 100 : undefined,
  });
}

export function deleteShipment(id: string): boolean {
  const before = shipments.length;
  shipments = shipments.filter((s) => s.id !== id);
  if (shipments.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Vehicles CRUD ---
export function createVehicle(payload: Omit<Vehicle, 'id'>): Vehicle {
  const created: Vehicle = { ...payload, id: `V-${Date.now()}` };
  vehicles = [created, ...vehicles];
  persistState();
  return created;
}

export function updateVehicle(id: string, patch: Partial<Vehicle>): Vehicle | null {
  let updated: Vehicle | null = null;
  vehicles = vehicles.map((v) => {
    if (v.id !== id) return v;
    updated = { ...v, ...patch, id: v.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function deleteVehicle(id: string): boolean {
  const before = vehicles.length;
  vehicles = vehicles.filter((v) => v.id !== id);
  if (vehicles.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Payments CRUD ---
export function createPayment(payload: Omit<PaymentItem, 'id'>): PaymentItem {
  const created: PaymentItem = { ...payload, id: `PAY-${Date.now()}` };
  payments = [created, ...payments];
  persistState();
  return created;
}

export function updatePayment(id: string, patch: Partial<PaymentItem>): PaymentItem | null {
  let updated: PaymentItem | null = null;
  payments = payments.map((p) => {
    if (p.id !== id) return p;
    updated = { ...p, ...patch, id: p.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function markPaymentPaid(id: string): PaymentItem | null {
  return updatePayment(id, { status: 'paid' });
}

export function deletePayment(id: string): boolean {
  const before = payments.length;
  payments = payments.filter((p) => p.id !== id);
  if (payments.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Personnel CRUD ---
export function createPersonnel(payload: Omit<Personnel, 'id'>): Personnel {
  const created: Personnel = { ...payload, id: `P-${Date.now()}` };
  personnel = [created, ...personnel];
  persistState();
  return created;
}

export function updatePersonnel(id: string, patch: Partial<Personnel>): Personnel | null {
  let updated: Personnel | null = null;
  personnel = personnel.map((p) => {
    if (p.id !== id) return p;
    updated = { ...p, ...patch, id: p.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function deletePersonnel(id: string): boolean {
  const before = personnel.length;
  personnel = personnel.filter((p) => p.id !== id);
  if (personnel.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Compliance CRUD ---
export function createCompliance(payload: Omit<ComplianceItem, 'id'>): ComplianceItem {
  const created: ComplianceItem = { ...payload, id: `CMP-${Date.now()}` };
  compliance = [created, ...compliance];
  persistState();
  return created;
}

export function updateCompliance(
  id: string,
  patch: Partial<ComplianceItem>
): ComplianceItem | null {
  let updated: ComplianceItem | null = null;
  compliance = compliance.map((c) => {
    if (c.id !== id) return c;
    updated = { ...c, ...patch, id: c.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function toggleComplianceRenewal(id: string): ComplianceItem | null {
  const existing = compliance.find((c) => c.id === id);
  if (!existing) return null;
  return updateCompliance(id, { renewalScheduled: !existing.renewalScheduled });
}

export function deleteCompliance(id: string): boolean {
  const before = compliance.length;
  compliance = compliance.filter((c) => c.id !== id);
  if (compliance.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Tax / SGK CRUD ---
export function createTaxSgk(payload: Omit<TaxSgkItem, 'id'>): TaxSgkItem {
  const created: TaxSgkItem = { ...payload, id: `TAX-${Date.now()}` };
  taxSgk = [created, ...taxSgk];
  persistState();
  return created;
}

export function updateTaxSgk(id: string, patch: Partial<TaxSgkItem>): TaxSgkItem | null {
  let updated: TaxSgkItem | null = null;
  taxSgk = taxSgk.map((t) => {
    if (t.id !== id) return t;
    updated = { ...t, ...patch, id: t.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function advanceTaxStatus(id: string): TaxSgkItem | null {
  const item = taxSgk.find((t) => t.id === id);
  if (!item) return null;
  const next =
    item.status === 'preparing' ? 'approved' : item.status === 'approved' ? 'paid' : item.status;
  return updateTaxSgk(id, { status: next });
}

export function deleteTaxSgk(id: string): boolean {
  const before = taxSgk.length;
  taxSgk = taxSgk.filter((t) => t.id !== id);
  if (taxSgk.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Spare Parts & Requests CRUD ---
export function createPart(payload: Omit<SparePart, 'id'>): SparePart {
  const created: SparePart = { ...payload, id: `SP-${Date.now()}` };
  parts = [created, ...parts];
  persistState();
  return created;
}

export function updatePart(id: string, patch: Partial<SparePart>): SparePart | null {
  let updated: SparePart | null = null;
  parts = parts.map((p) => {
    if (p.id !== id) return p;
    updated = { ...p, ...patch, id: p.id };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function adjustPartStock(id: string, delta: number): SparePart | null {
  const existing = parts.find((p) => p.id === id);
  if (!existing) return null;
  return updatePart(id, { stock: Math.max(0, existing.stock + delta) });
}

export function deletePart(id: string): boolean {
  const before = parts.length;
  parts = parts.filter((p) => p.id !== id);
  if (parts.length !== before) {
    persistState();
    return true;
  }
  return false;
}

export function issuePart(payload: {
  sku: string;
  plate: string;
  qty: number;
  mechanic: string;
}): { part: SparePart; request: PartRequest } | null {
  const targetPart = parts.find((p) => p.sku === payload.sku);
  if (!targetPart) return null;
  const qty = Math.max(1, Math.min(50, Number(payload.qty) || 1));

  let updatedPart = targetPart;
  parts = parts.map((p) => {
    if (p.sku !== payload.sku) return p;
    updatedPart = { ...p, stock: Math.max(0, p.stock - qty) };
    return updatedPart;
  });

  const createdRequest: PartRequest = {
    id: `PR-${Date.now()}`,
    ticketNo: `AT-2026-${312 + partRequests.length}`,
    plate: payload.plate,
    partSku: payload.sku,
    partNameTr: targetPart.nameTr,
    partNameEn: targetPart.nameEn,
    qty,
    mechanic: payload.mechanic,
    requestDate: '02.12.2026 · 13:05',
    status: 'installing',
  };
  partRequests = [createdRequest, ...partRequests];
  persistState();
  return { part: updatedPart, request: createdRequest };
}

export function updatePartRequestStatus(
  id: string,
  status: PartRequestStatus
): PartRequest | null {
  let updated: PartRequest | null = null;
  partRequests = partRequests.map((r) => {
    if (r.id !== id) return r;
    updated = { ...r, status };
    return updated;
  });
  if (updated) persistState();
  return updated;
}

export function deletePartRequest(id: string): boolean {
  const before = partRequests.length;
  partRequests = partRequests.filter((r) => r.id !== id);
  if (partRequests.length !== before) {
    persistState();
    return true;
  }
  return false;
}

// --- Settings & Company Profile ---
export function updateCompanyProfile(patch: Partial<CompanyProfile>): CompanyProfile {
  companyProfile = { ...companyProfile, ...patch };
  persistState();
  return companyProfile;
}

export function setWarningDays(days: number): number {
  warningDaysThreshold = Math.max(7, Math.min(45, Number(days) || 15));
  persistState();
  return warningDaysThreshold;
}
