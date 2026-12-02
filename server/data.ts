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

let shipments: Shipment[] = [];

let vehicles: Vehicle[] = [];

let personnel: Personnel[] = [];

let payments: PaymentItem[] = [];

let compliance: ComplianceItem[] = [];

let taxSgk: TaxSgkItem[] = [];

let parts: SparePart[] = [];

let partRequests: PartRequest[] = [];

const alerts: OperationalAlert[] = [];

const monthlyPerformance: MonthlyPerfPoint[] = [];

const schedule: DispatchScheduleItem[] = [];

const corridors: RouteCorridor[] = [];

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
