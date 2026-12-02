import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Menu,
  Search,
  UserCheck,
  AlertTriangle,
  AlertCircle,
  Info,
  LogOut,
  FileSpreadsheet,
} from 'lucide-react';
import { CustomCategory, NavRoute, OperationalAlert, Shipment, SparePart, Vehicle } from '../../types';
import { useLanguage } from '../../i18n/translations';

interface TopBarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenMobileMenu: () => void;
  alerts: OperationalAlert[];
  shipments: Shipment[];
  vehicles: Vehicle[];
  parts: SparePart[];
  customCategories?: CustomCategory[];
  managerName: string;
  managerRole: string;
  saveState: 'idle' | 'saving' | 'saved';
  lastSavedAt: string;
  onExportFullExcel: () => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeRoute,
  onNavigate,
  onOpenMobileMenu,
  alerts,
  shipments,
  vehicles,
  parts,
  customCategories = [],
  managerName,
  managerRole,
  saveState,
  lastSavedAt,
  onExportFullExcel,
  onLogout,
}) => {
  const { lang, setLang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readAll, setReadAll] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  const initials = useMemo(() => {
    const tokens = managerName.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return 'AS';
    if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
    return `${tokens[0][0]}${tokens[tokens.length - 1][0]}`.toUpperCase();
  }, [managerName]);

  const savedTimeLabel = useMemo(() => {
    try {
      const d = new Date(lastSavedAt);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleTimeString(lang === 'tr' ? 'tr-TR' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }, [lastSavedAt, lang]);

  const formattedDate = useMemo(() => {
    return new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      weekday: 'long',
    });
  }, [lang]);

  const routeTitle = useMemo(() => {
    if (activeRoute.startsWith('custom:')) {
      const id = activeRoute.slice('custom:'.length);
      const found = customCategories.find((c) => c.id === id);
      return found ? found.name : lang === 'tr' ? 'Özel Kategori' : 'Custom Category';
    }
    const map: Record<string, string> = {
      dashboard: t.nav.dashboard,
      'transport-shipments': `${t.nav.transport} / ${t.nav.transportShipments}`,
      'transport-fleet': `${t.nav.transport} / ${t.nav.transportFleet}`,
      'transport-routes': `${t.nav.transport} / ${t.nav.transportRoutes}`,
      'transport-trio': `${t.nav.transport} / ${t.nav.transportTrio}`,
      payments: t.nav.payments,
      personnel: t.nav.personnel,
      insurance: t.nav.insurance,
      'tax-sgk': t.nav.taxSgk,
      'parts-filters': `${t.nav.parts} / ${t.nav.partsFilters}`,
      'parts-mechanical': `${t.nav.parts} / ${t.nav.partsMechanical}`,
      'parts-requests': `${t.nav.parts} / ${t.nav.partsRequests}`,
      'data-hub': t.nav.dataHub,
      settings: t.nav.settings,
    };
    return map[activeRoute] || t.nav.dashboard;
  }, [activeRoute, t, customCategories, lang]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ label: string; sub: string; route: NavRoute }> = [];

    shipments.forEach((s) => {
      if (
        s.id.toLowerCase().includes(q) ||
        s.plate.toLowerCase().includes(q) ||
        s.driverName.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q)
      ) {
        results.push({
          label: `${s.id} · ${s.plate}`,
          sub: `${s.origin} → ${s.destination} (${s.driverName})`,
          route: 'transport-shipments',
        });
      }
    });

    vehicles.forEach((v) => {
      if (v.plate.toLowerCase().includes(q) || v.model.toLowerCase().includes(q)) {
        results.push({
          label: `${v.plate} · ${v.model}`,
          sub: v.currentLocation,
          route: 'transport-fleet',
        });
      }
    });

    parts.forEach((p) => {
      if (
        p.sku.toLowerCase().includes(q) ||
        p.nameTr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q)
      ) {
        results.push({
          label: `${p.sku}`,
          sub: lang === 'tr' ? p.nameTr : p.nameEn,
          route: p.category === 'filter' ? 'parts-filters' : 'parts-mechanical',
        });
      }
    });

    return results.slice(0, 7);
  }, [query, shipments, vehicles, parts, lang]);

  const unreadCount = readAll ? 0 : alerts.length;

  return (
    <header className="h-14 sm:h-16 bg-[#0B2147] text-white border-b border-white/10 px-3 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20 shadow-sm">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white active:scale-95 transition-transform"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="text-sm sm:text-base font-bold tracking-tight truncate text-white">
              {routeTitle}
            </h1>
            <span
              className={`lg:hidden inline-block w-2 h-2 rounded-full shrink-0 ${
                saveState === 'saving' ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
              }`}
              title={saveState === 'saving' ? t.saving : t.autoSaved}
            />
          </div>
          <p className="hidden sm:block text-[11px] text-slate-300 truncate">
            {t.brandName} · {t.portalSubtitle}
          </p>
        </div>
      </div>

      {/* Center-right: Global Search */}
      <div className="relative flex-1 max-w-md hidden lg:block">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-white/10 hover:bg-white/15 focus:bg-white text-white focus:text-slate-900 placeholder-slate-300 focus:placeholder-slate-400 text-xs rounded-lg pl-9 pr-3 py-2 border border-white/15 focus:border-white focus:outline-none transition-colors"
          />
        </div>
        {searchFocused && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50">
            {searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-500">{t.noSearchResults}</div>
            ) : (
              searchResults.map((item, idx) => (
                <button
                  key={`${item.label}-${idx}`}
                  onMouseDown={() => {
                    onNavigate(item.route);
                    setQuery('');
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 border-b last:border-b-0 border-slate-100 flex flex-col"
                >
                  <span className="text-xs font-bold text-[#0B2147]">{item.label}</span>
                  <span className="text-[11px] text-slate-500 truncate">{item.sub}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right: Auto-save status, Date, TR|EN toggle, Notifications, Manager Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 text-[11px] font-medium text-slate-200 border border-white/10"
          title={lastSavedAt}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              saveState === 'saving' ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
            }`}
          />
          <span>
            {saveState === 'saving'
              ? t.saving
              : `${t.autoSaved}${savedTimeLabel ? ` · ${savedTimeLabel}` : ''}`}
          </span>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-slate-100 border border-white/10">
          <Calendar className="w-3.5 h-3.5 text-slate-300" />
          <span>{formattedDate}</span>
        </div>

        <button
          onClick={onExportFullExcel}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
          title={t.excelReport}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t.excelReport}</span>
        </button>

        {/* TR | EN Language Switcher */}
        <div
          className="flex items-center bg-[#06132B] rounded-lg p-0.5 border border-white/15"
          role="group"
          aria-label="Language toggle"
        >
          <button
            onClick={() => setLang('tr')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
              lang === 'tr' ? 'bg-[#C41E3A] text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            TR
          </button>
          <button
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
              lang === 'en' ? 'bg-[#C41E3A] text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            EN
          </button>
        </div>

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen((o) => !o)}
            className="relative p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label={t.notifications}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C41E3A] text-[10px] font-bold flex items-center justify-center border border-[#0B2147]">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="asav-view-enter fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[68px] sm:top-auto sm:mt-2 sm:w-96 bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-[#0B2147]">{t.notifications}</span>
                <button
                  onClick={() => setReadAll(true)}
                  className="text-[11px] font-semibold text-[#A81B33] hover:underline"
                >
                  {t.markAllRead}
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {alerts.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    {lang === 'tr'
                      ? 'Aktif operasyon uyarısı bulunmuyor.'
                      : 'No active operational alerts.'}
                  </div>
                ) : (
                  alerts.map((al) => (
                    <button
                      key={al.id}
                      onClick={() => {
                        onNavigate(al.targetRoute);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start gap-2.5"
                    >
                      {al.severity === 'critical' ? (
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      ) : al.severity === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {lang === 'tr' ? al.titleTr : al.titleEn}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {lang === 'tr' ? al.detailTr : al.detailEn}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Internal Manager Profile & Logout */}
        <div className="hidden md:flex items-center gap-2.5 pl-2 border-l border-white/15">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#C41E3A] to-[#8B1326] flex items-center justify-center text-xs font-bold text-white shadow">
            {initials}
          </div>
          <div className="leading-tight">
            <div className="text-xs font-semibold text-white flex items-center gap-1">
              {managerName}
              <UserCheck className="w-3 h-3 text-emerald-400" />
            </div>
            <div className="text-[10.5px] text-slate-300">{managerRole}</div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#C41E3A] text-white text-xs font-semibold border border-white/15 transition-colors"
          title={t.logout}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t.logout}</span>
        </button>
      </div>
    </header>
  );
};
