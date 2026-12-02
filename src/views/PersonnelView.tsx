import React, { useMemo, useState } from 'react';
import { Users, Truck, Wrench, Briefcase, Phone, Plus, Pencil, Trash2, FileSpreadsheet, Upload } from 'lucide-react';
import { Personnel, PersonnelRole, PersonnelStatus } from '../types';
import { useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ExcelImportModal } from '../components/common/ExcelImportModal';
import { exportSheetToExcel, trPersonnelRole, trPersonnelStatus } from '../utils/excel';

interface PersonnelViewProps {
  personnel: Personnel[];
  onCreatePersonnel: (payload: Omit<Personnel, 'id'>) => void;
  onUpdatePersonnel: (id: string, patch: Partial<Personnel>) => void;
  onDeletePersonnel: (id: string) => void;
  onImportPersonnel: (items: Personnel[], mode: 'append' | 'replace') => Promise<void>;
}

const emptyPerson: Omit<Personnel, 'id'> = {
  name: '',
  role: 'driver',
  phone: '',
  assignedPlate: '',
  status: 'available',
  srcExpiry: '',
  psikoteknikExpiry: '',
  weeklyDriveHours: 0,
  maxDriveHours: 56,
  rating: 5.0,
};

export const PersonnelView: React.FC<PersonnelViewProps> = ({
  personnel,
  onCreatePersonnel,
  onUpdatePersonnel,
  onDeletePersonnel,
  onImportPersonnel,
}) => {
  const { lang, t } = useLanguage();
  const [roleFilter, setRoleFilter] = useState<'all' | PersonnelRole>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Personnel, 'id'>>(emptyPerson);

  const filtered = useMemo(() => {
    if (roleFilter === 'all') return personnel;
    return personnel.filter((p) => p.role === roleFilter);
  }, [personnel, roleFilter]);

  const driverCount = personnel.filter((p) => p.role === 'driver').length;
  const onTripCount = personnel.filter((p) => p.status === 'on_trip').length;
  const mechCount = personnel.filter((p) => p.role === 'mechanic').length;

  const openNew = () => {
    setEditingId(null);
    setForm(emptyPerson);
    setModalOpen(true);
  };

  const openEdit = (p: Personnel) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      role: p.role,
      phone: p.phone,
      assignedPlate: p.assignedPlate,
      status: p.status,
      srcExpiry: p.srcExpiry,
      psikoteknikExpiry: p.psikoteknikExpiry,
      weeklyDriveHours: p.weeklyDriveHours,
      maxDriveHours: p.maxDriveHours,
      rating: p.rating,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) onUpdatePersonnel(editingId, form);
    else onCreatePersonnel(form);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title={lang === 'tr' ? 'Toplam Kayıtlı Kadro' : 'Total Roster'}
          value={`${personnel.length}`}
          subtitle={lang === 'tr' ? 'Aktif bordrolu personel' : 'Active payroll staff'}
          icon={Users}
          accent="navy"
        />
        <KpiCard
          title={lang === 'tr' ? 'Seferdeki Şoförler' : 'Drivers On Trip'}
          value={`${onTripCount} / ${driverCount}`}
          subtitle={lang === 'tr' ? 'Takograf takibi aktif' : 'Tachograph monitored'}
          icon={Truck}
          accent="emerald"
        />
        <KpiCard
          title={lang === 'tr' ? 'DAF Atölye Teknisyeni' : 'DAF Workshop Techs'}
          value={`${mechCount}`}
          subtitle={lang === 'tr' ? 'Sakarya merkez servis' : 'Sakarya central bay'}
          icon={Wrench}
          accent="crimson"
        />
        <KpiCard
          title={lang === 'tr' ? 'Sevkiyat & Operasyon' : 'Dispatch & Ops'}
          value={`${personnel.filter((p) => p.role === 'operations').length}`}
          subtitle={lang === 'tr' ? 'ÜDY-3 & gümrük planlama' : 'Dispatch & customs'}
          icon={Briefcase}
          accent="amber"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'driver', 'mechanic', 'operations'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  roleFilter === r
                    ? 'bg-[#0B2147] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {r === 'all' ? t.dashboard.allStatuses : t.categories[r]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2147] text-xs font-bold shadow-sm transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.importExcel}
            </button>
            <button
              onClick={() =>
                exportSheetToExcel(
                  'Personel',
                  `ASAV-Personel-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  filtered.map((p) => ({
                    'Ad Soyad': p.name,
                    Görev: trPersonnelRole(p.role),
                    Telefon: p.phone,
                    'Zimmetli Araç': p.assignedPlate,
                    'Haftalık Takograf (sa)': p.weeklyDriveHours,
                    SRC: p.srcExpiry,
                    Psikoteknik: p.psikoteknikExpiry,
                    Durum: trPersonnelStatus(p.status),
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {t.exportExcel}
            </button>
            <button
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.addNew}
            </button>
          </div>
        </div>

        {/* Mobile Personnel Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {lang === 'tr' ? 'Henüz kayıtlı personel bulunmuyor.' : 'No personnel recorded yet.'}
              </p>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2147] text-white text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" />
                {t.importExcel}
              </button>
            </div>
          ) : (
            filtered.map((p) => (
              <div key={p.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{p.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.categories[p.role]} · <strong className="text-[#0B2147]">{p.assignedPlate}</strong>
                    </div>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <a href={`tel:${p.phone}`} className="text-[#0B2147] font-semibold flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {p.phone}
                  </a>
                  <span className="tabular-nums">
                    Takograf: {p.weeklyDriveHours}/{p.maxDriveHours} sa
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span>SRC: {p.srcExpiry}</span>
                  <button
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold"
                  >
                    <Pencil className="w-3 h-3" />
                    {t.edit}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">{t.tables.personnelName}</th>
                <th className="py-3 px-4">{t.tables.role}</th>
                <th className="py-3 px-4">{t.tables.assignedTruck}</th>
                <th className="py-3 px-4">{t.tables.tachograph}</th>
                <th className="py-3 px-4">{t.tables.documents}</th>
                <th className="py-3 px-4">{t.tables.status}</th>
                <th className="py-3 px-4">{t.tables.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-400">
                    {lang === 'tr' ? 'Henüz kayıtlı personel bulunmuyor.' : 'No personnel recorded yet.'}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const pct = Math.min(
                    100,
                    Math.round((p.weeklyDriveHours / Math.max(1, p.maxDriveHours)) * 100)
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{p.name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          {p.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {t.categories[p.role]}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#0B2147]">{p.assignedPlate}</td>
                      <td className="py-3.5 px-4 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
                          <span className="text-slate-600">
                            {p.weeklyDriveHours} / {p.maxDriveHours} sa
                          </span>
                          <span className="font-bold text-slate-800">%{pct}</span>
                        </div>
                        <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct > 85 ? 'bg-[#C41E3A]' : 'bg-[#0B2147]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-700">SRC: {p.srcExpiry}</div>
                        <div className="text-[11px] text-slate-500">Psiko: {p.psikoteknikExpiry}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#0B2147] text-slate-700 hover:text-white text-[11px] font-semibold transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          {t.edit}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `${t.edit}: ${form.name}` : t.addNew}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {t.tables.personnelName}
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Telefon</label>
              <input
                type="text"
                required
                placeholder="+90 5XX XXX XX XX"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.role}</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as PersonnelRole })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="driver">{t.categories.driver}</option>
                <option value="mechanic">{t.categories.mechanic}</option>
                <option value="operations">{t.categories.operations}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.status}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PersonnelStatus })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="on_trip">{t.status.on_trip}</option>
                <option value="available">{t.status.available}</option>
                <option value="resting">{t.status.resting}</option>
                <option value="on_leave">{t.status.on_leave}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.tables.assignedTruck}</label>
              <input
                type="text"
                placeholder="54 ABC 123"
                value={form.assignedPlate}
                onChange={(e) => setForm({ ...form, assignedPlate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {t.tables.tachograph} (sa)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={form.weeklyDriveHours}
                onChange={(e) => setForm({ ...form, weeklyDriveHours: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">SRC</label>
              <input
                type="text"
                value={form.srcExpiry}
                onChange={(e) => setForm({ ...form, srcExpiry: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Psikoteknik</label>
              <input
                type="text"
                value={form.psikoteknikExpiry}
                onChange={(e) => setForm({ ...form, psikoteknikExpiry: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  onDeletePersonnel(editingId);
                  setModalOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.delete}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white font-bold"
              >
                {t.actions.save}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ExcelImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="personnel"
        title={`${t.importExcel} · ${t.nav.personnel}`}
        onImport={(items, mode) => onImportPersonnel(items as Personnel[], mode)}
      />
    </div>
  );
};
