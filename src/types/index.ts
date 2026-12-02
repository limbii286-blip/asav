export type Language = 'tr' | 'en';

export type NavRoute =
  | 'dashboard'
  | 'transport-shipments'
  | 'transport-fleet'
  | 'transport-routes'
  | 'transport-trio'
  | 'transport-monthly'
  | 'transport-fuel'
  | 'payments'
  | 'personnel'
  | 'insurance'
  | 'tax-sgk'
  | 'parts-filters'
  | 'parts-mechanical'
  | 'parts-requests'
  | 'data-hub'
  | 'settings'
  | `custom:${string}`;

export type ShipmentStatus = 'in_transit' | 'loading' | 'customs' | 'delayed' | 'delivered';
export type VehicleStatus = 'on_road' | 'loading' | 'maintenance' | 'idle';
export type PersonnelRole = 'driver' | 'mechanic' | 'operations';
export type PersonnelStatus = 'on_trip' | 'resting' | 'available' | 'on_leave';
export type PaymentDirection = 'receivable' | 'payable';
export type PaymentCategory = 'freight_income' | 'fuel' | 'parts_supply' | 'maintenance' | 'toll_hgs';
export type PaymentStatus = 'paid' | 'pending' | 'overdue';
export type ComplianceType = 'tuvturk' | 'kasko' | 'trafik' | 'cmr' | 'egzoz';
export type TaxCategory = 'sgk' | 'kdv' | 'muhtasar' | 'mtv' | 'gecici';
export type TaxStatus = 'paid' | 'approved' | 'preparing' | 'overdue';
export type PartCategory = 'filter' | 'brake' | 'engine' | 'drivetrain';
export type PartRequestStatus = 'pending' | 'installing' | 'completed';
export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface Shipment {
  id: string;
  plate: string;
  tractorModel: string;
  driverName: string;
  origin: string;
  destination: string;
  cargo: string;
  weightTons: number;
  progressPct: number;
  eta: string;
  departureTime: string;
  status: ShipmentStatus;
  distanceKm: number;
  freightAmountTry: number;
  notes: string;
}

export interface Vehicle {
  id: string;
  plate: string;
  trailerPlate: string;
  model: string;
  year: number;
  status: VehicleStatus;
  driverName: string;
  odometerKm: number;
  nextServiceKm: number;
  fuelAvgL100: number;
  currentLocation: string;
  assignedRoute: string;
  lat?: number;
  lng?: number;
  speedKmh?: number;
  ignition?: 'on' | 'idle' | 'off';
  fuelLevelPct?: number;
  lastSignalAt?: string;
}

export interface TrioConfig {
  mode: 'demo' | 'live';
  apiBaseUrl: string;
  apiKey: string;
  username?: string;
  password?: string;
  refreshIntervalSec: number;
  lastSyncAt: string;
}

export interface AiConfig {
  enabled: boolean;
  geminiApiKey: string;
  model: string;
  fullAuthority?: boolean;
}

export interface SiteAnnouncement {
  text: string;
  tone: 'info' | 'warning' | 'success' | 'danger';
}

export interface SiteConfig {
  brandName?: string;
  portalSubtitle?: string;
  sidebarFooterTitle?: string;
  announcement?: SiteAnnouncement | null;
  hiddenRoutes?: string[];
  dashboardTitles?: {
    transportCardTitle?: string;
    transportCardDesc?: string;
    partsCardTitle?: string;
    partsCardDesc?: string;
  };
}

export interface CustomCategory {
  id: string;
  name: string;
  description?: string;
  columns: string[];
  rows: Array<Record<string, string>>;
  createdAt: string;
  updatedAt: string;
}

export type CategoryLabelOverrides = Partial<Record<string, string>>;

export interface Personnel {
  id: string;
  name: string;
  role: PersonnelRole;
  phone: string;
  assignedPlate: string;
  status: PersonnelStatus;
  srcExpiry: string;
  psikoteknikExpiry: string;
  weeklyDriveHours: number;
  maxDriveHours: number;
  rating: number;
}

export interface PaymentItem {
  id: string;
  invoiceNo: string;
  counterparty: string;
  category: PaymentCategory;
  direction: PaymentDirection;
  dueDate: string;
  amountTry: number;
  status: PaymentStatus;
}

export interface ComplianceItem {
  id: string;
  plate: string;
  vehicleModel: string;
  type: ComplianceType;
  provider: string;
  policyNo: string;
  expiryDate: string;
  daysRemaining: number;
  annualCostTry: number;
  renewalScheduled: boolean;
}

export interface TaxSgkItem {
  id: string;
  code: string;
  titleTr: string;
  titleEn: string;
  category: TaxCategory;
  period: string;
  dueDate: string;
  daysRemaining: number;
  amountTry: number;
  status: TaxStatus;
}

export interface SparePart {
  id: string;
  sku: string;
  nameTr: string;
  nameEn: string;
  category: PartCategory;
  compatibleModels: string;
  stock: number;
  minStock: number;
  unitPriceTry: number;
  binLocation: string;
  lastRestocked: string;
}

export interface PartRequest {
  id: string;
  ticketNo: string;
  plate: string;
  partSku: string;
  partNameTr: string;
  partNameEn: string;
  qty: number;
  mechanic: string;
  requestDate: string;
  status: PartRequestStatus;
}

export interface OperationalAlert {
  id: string;
  severity: AlertSeverity;
  domain: string;
  titleTr: string;
  titleEn: string;
  detailTr: string;
  detailEn: string;
  timestamp: string;
  targetRoute: NavRoute;
}

export interface MonthlyPerfPoint {
  monthTr: string;
  monthEn: string;
  revenueTryK: number;
  fuelCostTryK: number;
  maintenanceCostTryK: number;
  trips: number;
}

export interface DispatchScheduleItem {
  id: string;
  time: string;
  plate: string;
  route: string;
  driver: string;
  bay: string;
  status: 'departed' | 'loading' | 'scheduled';
}

export interface RouteCorridor {
  id: string;
  name: string;
  origin: string;
  destination: string;
  distanceKm: number;
  avgTransitHours: number;
  activeTrucks: number;
  weeklyTrips: number;
  onTimePct: number;
  fromCoords: [number, number];
  toCoords: [number, number];
}

export interface CompanyProfile {
  legalName: string;
  taxOfficeId: string;
  hubAddress: string;
  transportLicense: string;
  managerName: string;
  managerRoleTr: string;
  managerRoleEn: string;
  accessRoles: Array<{ role: string; access: string }>;
}

export interface MonthlyTripRow {
  id: string;
  seq: number;
  date: string;
  tractorPlate: string;
  trailerPlate: string;
  driver: string;
  firm: string;
  invoiceAmount: number;
  invoiceNo: string;
  plannedPayDate: string;
  paymentStatus: 'ÖDENDİ' | 'BEKLİYOR';
  hgs: number;
  commission: number;
  allowance: number;
  fuel: number;
  otherExpense: number;
  route: string;
  phone: string;
  note: string;
}

export interface FuelKmLog {
  id: string;
  date: string;
  startKm: number;
  endKm: number;
  startTankL: number;
  endTankL: number;
  fuelUsedL: number;
  fuelAmountTry: number;
  station?: string;
  note?: string;
}

export interface MonthlyVehicleSheet {
  id: string;
  monthKey: string;
  monthLabel: string;
  sheetTitle: string;
  tractorPlate: string;
  trailerPlate: string;
  defaultDriver: string;
  trips: MonthlyTripRow[];
  fuelLogs: FuelKmLog[];
}

export interface FirmDirectoryEntry {
  id: string;
  no: number;
  name: string;
  phone: string;
  defaultTermDays?: string;
}

export interface DashboardSnapshot {
  lastSavedAt: string;
  companyProfile: CompanyProfile;
  warningDaysThreshold: number;
  trioConfig?: TrioConfig;
  aiConfig?: AiConfig;
  siteConfig?: SiteConfig;
  categoryLabels?: CategoryLabelOverrides;
  customCategories?: CustomCategory[];
  monthlySheets?: MonthlyVehicleSheet[];
  firmDirectory?: FirmDirectoryEntry[];
  shipments: Shipment[];
  vehicles: Vehicle[];
  personnel: Personnel[];
  payments: PaymentItem[];
  compliance: ComplianceItem[];
  taxSgk: TaxSgkItem[];
  parts: SparePart[];
  partRequests: PartRequest[];
  alerts: OperationalAlert[];
  monthlyPerformance: MonthlyPerfPoint[];
  schedule: DispatchScheduleItem[];
  corridors: RouteCorridor[];
}
