import React, { useEffect, useState } from 'react';
import { Building2, BellRing, Shield, Globe, Download } from 'lucide-react';
import { CompanyProfile, DashboardSnapshot } from '../types';
import { useLanguage } from '../i18n/translations';

interface SettingsViewProps {
  snapshot: DashboardSnapshot;
  warningDaysThreshold: number;
  onChangeWarningDays: (days: number) => void;
  onSaveWarningDays: (days: number) => void;
  onSaveProfile: (patch: Partial<CompanyProfile>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  snapshot,
  warningDaysThreshold,
  onChangeWarningDays,
  onSaveWarningDays,
  onSaveProfile,
}) => {
  const { lang, setLang, t } = useLanguage();
  const [profile, setProfile] = useState<CompanyProfile>(snapshot.companyProfile);

  useEffect(() => {
    setProfile(snapshot.companyProfile);
  }, [snapshot.companyProfile]);

  const handleProfileField = (field: keyof CompanyProfile, value: string) => {
    const next = { ...profile, [field]: value };
    setProfile(next);
    onSaveProfile({ [field]: value });
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asav-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Editable Company & Manager Profile (Auto-saves) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B2147]/10 text-[#0B2147] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'tr' ? 'Şirket & Yönetici Profili' : 'Company & Manager Profile'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'tr'
                  ? 'Yapılan değişiklikler anında otomatik kaydedilir'
                  : 'Changes auto-save automatically'}
              </p>
            </div>
          </div>
          <button
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {t.downloadBackup}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 font-semibold mb-1">
              {lang === 'tr' ? 'Ticari Unvan' : 'Legal Name'}
            </label>
            <input
              type="text"
              value={profile.legalName}
              onChange={(e) => handleProfileField('legalName', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-slate-900 focus:outline-none focus:border-[#0B2147]"
            />
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">
              {lang === 'tr' ? 'Vergi Dairesi / No' : 'Tax Office / ID'}
            </label>
            <input
              type="text"
              value={profile.taxOfficeId}
              onChange={(e) => handleProfileField('taxOfficeId', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-semibold text-slate-900 focus:outline-none focus:border-[#0B2147]"
            />
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">
              {lang === 'tr' ? 'Merkez Garaj & Atölye' : 'Central Hub & Workshop'}
            </label>
            <input
              type="text"
              value={profile.hubAddress}
              onChange={(e) => handleProfileField('hubAddress', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-slate-900 focus:outline-none focus:border-[#0B2147]"
            />
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">
              {lang === 'tr' ? 'Yetki Belgesi' : 'Transport License'}
            </label>
            <input
              type="text"
              value={profile.transportLicense}
              onChange={(e) => handleProfileField('transportLicense', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-semibold text-slate-900 focus:outline-none focus:border-[#0B2147]"
            />
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">
              {lang === 'tr' ? 'Yetkili Müdür' : 'Operations Manager'}
            </label>
            <input
              type="text"
              value={profile.managerName}
              onChange={(e) => handleProfileField('managerName', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-[#0B2147] focus:outline-none focus:border-[#0B2147]"
            />
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">
              {lang === 'tr' ? 'Ünvan (TR)' : 'Title (EN)'}
            </label>
            <input
              type="text"
              value={lang === 'tr' ? profile.managerRoleTr : profile.managerRoleEn}
              onChange={(e) =>
                handleProfileField(
                  lang === 'tr' ? 'managerRoleTr' : 'managerRoleEn',
                  e.target.value
                )
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-slate-900 focus:outline-none focus:border-[#0B2147]"
            />
          </div>
        </div>
      </div>

      {/* Alert Thresholds */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#A81B33]/10 text-[#A81B33] flex items-center justify-center">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'tr' ? 'Operasyon Uyarı Eşikleri' : 'Operational Alert Thresholds'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'tr'
                ? 'Sigorta - Muayene erken uyarı penceresini ayarlayın'
                : 'Configure early-warning window for inspections & policies'}
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-700">
              {lang === 'tr' ? 'Muayene / Poliçe Uyarı Süresi' : 'Inspection / Policy Lead Time'}
            </span>
            <span className="font-mono font-bold text-[#0B2147] text-sm">
              {warningDaysThreshold} {lang === 'tr' ? 'gün' : 'days'}
            </span>
          </div>
          <input
            type="range"
            min={7}
            max={45}
            value={warningDaysThreshold}
            onChange={(e) => {
              const val = Number(e.target.value);
              onChangeWarningDays(val);
              onSaveWarningDays(val);
            }}
            className="w-full accent-[#A81B33]"
          />
        </div>
      </div>

      {/* Language & Portal Preferences */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'tr' ? 'Dil & Bölge Ayarları' : 'Language & Regional Settings'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'tr' ? 'Panel arayüz dili ve para birimi' : 'Portal UI language & currency'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLang('tr')}
            className={`px-4 py-2 rounded-lg text-xs font-bold border ${
              lang === 'tr'
                ? 'bg-[#0B2147] text-white border-[#0B2147]'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            Türkçe (TR)
          </button>
          <button
            onClick={() => setLang('en')}
            className={`px-4 py-2 rounded-lg text-xs font-bold border ${
              lang === 'en'
                ? 'bg-[#0B2147] text-white border-[#0B2147]'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            English (EN)
          </button>
        </div>
      </div>

      {/* Internal Access Roles */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'tr' ? 'İç Yetkilendirme Matrisi' : 'Internal Access Matrix'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'tr' ? 'Operasyon ve muhasebe erişim rolleri' : 'Operations & finance role permissions'}
            </p>
          </div>
        </div>
        <div className="space-y-2 text-xs">
          {profile.accessRoles.map((r) => (
            <div
              key={r.role}
              className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200"
            >
              <span className="font-bold text-slate-800">{r.role}</span>
              <span className="text-slate-600">{r.access}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
