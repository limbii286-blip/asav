import React, { useEffect, useRef, useState } from 'react';
import {
  Home,
  Truck,
  CreditCard,
  Users,
  ShieldCheck,
  Landmark,
  Wrench,
  Sparkles,
  Table2,
  Settings,
  ChevronRight,
  ChevronDown,
  MapPin,
  X,
  LogOut,
} from 'lucide-react';
import { CustomCategory, NavRoute } from '../../types';
import { useLanguage } from '../../i18n/translations';
import { AsavLogo } from '../brand/AsavLogo';

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  complianceWarningCount: number;
  taxPendingCount: number;
  lowStockCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  managerName?: string;
  managerRole?: string;
  logoUrl?: string;
  customCategories?: CustomCategory[];
  hiddenRoutes?: string[];
  activeTrucksCount: number;
  totalTrucksCount: number;
  onLogout: () => void;
}

const SidebarShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const asideRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;

    const onWheel = (e: WheelEvent) => {
      const nav = aside.querySelector('nav');
      if (!nav || nav.scrollHeight <= nav.clientHeight) {
        e.preventDefault();
        return;
      }
      if (!nav.contains(e.target as Node)) {
        e.preventDefault();
        nav.scrollTop += e.deltaY;
        return;
      }
      const atTop = e.deltaY < 0 && nav.scrollTop <= 0;
      const atBottom =
        e.deltaY > 0 && nav.scrollTop + nav.clientHeight >= nav.scrollHeight - 1;
      if (atTop || atBottom) {
        e.preventDefault();
      }
    };

    aside.addEventListener('wheel', onWheel, { passive: false });
    return () => aside.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <aside
      ref={asideRef}
      className="w-[268px] h-full flex flex-col bg-gradient-to-b from-[#0B2147] via-[#091C3D] to-[#06132B] text-white border-r border-white/10 select-none overscroll-contain"
    >
      {children}
    </aside>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  complianceWarningCount,
  taxPendingCount,
  lowStockCount,
  mobileOpen,
  onCloseMobile,
  managerName,
  managerRole,
  logoUrl,
  customCategories = [],
  hiddenRoutes = [],
  activeTrucksCount,
  totalTrucksCount,
  onLogout,
}) => {
  const { lang, t } = useLanguage();
  const [transportOpen, setTransportOpen] = useState(true);
  const [partsOpen, setPartsOpen] = useState(true);
  const isHidden = (routeKey: string) =>
    routeKey !== 'dashboard' &&
    routeKey !== 'data-hub' &&
    routeKey !== 'settings' &&
    hiddenRoutes.includes(routeKey);

  const isTransportActive = activeRoute.startsWith('transport-');
  const isPartsActive = activeRoute.startsWith('parts-');

  useEffect(() => {
    if (!mobileOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleNav = (route: NavRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
      active
        ? 'bg-gradient-to-r from-[#9A162D] to-[#C41E3A] text-white shadow-md shadow-red-950/40'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  const subItemClass = (active: boolean) =>
    `w-full flex items-center gap-2.5 pl-9 pr-3 py-2 rounded-lg text-[12.5px] font-medium transition-all ${
      active
        ? 'bg-white/15 text-white font-semibold border-l-2 border-[#C41E3A]'
        : 'text-slate-300/90 hover:text-white hover:bg-white/5'
    }`;

  const sidebarContent = (
    <SidebarShell>
      {/* Curved White ASAV Crest Pocket (Reference Image 1 Signature) */}
      <div className="relative bg-white pt-3 pb-4 px-4 rounded-br-[36px] shadow-lg">
        <button
          onClick={onCloseMobile}
          className="lg:hidden absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleNav('dashboard')}
          className="w-full flex justify-center focus:outline-none"
          title={t.brandName}
        >
          <AsavLogo logoUrl={logoUrl} />
        </button>
        <div className="mt-1 h-1 w-24 mx-auto rounded-full bg-gradient-to-r from-[#0B2147] via-[#A81B33] to-[#0B2147]" />
        {managerName && (
          <div className="lg:hidden mt-2.5 pt-2 border-t border-slate-100 text-center">
            <div className="text-xs font-extrabold text-[#0B2147]">{managerName}</div>
            {managerRole && <div className="text-[10.5px] text-slate-500">{managerRole}</div>}
          </div>
        )}
      </div>

      {/* Navigation List (Faithful to Wireframe Image 2) */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3 py-4 space-y-1">
        {/* Ana Sayfa */}
        <button
          onClick={() => handleNav('dashboard')}
          className={navItemClass(activeRoute === 'dashboard')}
        >
          <span className="flex items-center gap-3">
            <Home className="w-4 h-4 shrink-0" />
            <span>{t.nav.dashboard}</span>
          </span>
        </button>

        {/* Nakliye İşlemleri (Expandable) */}
        <div className="pt-0.5">
          <div className={navItemClass(isTransportActive)}>
            <button
              type="button"
              onClick={() => {
                setTransportOpen(true);
                if (!isTransportActive) handleNav('transport-monthly');
              }}
              className="flex-1 flex items-center gap-3 text-left min-w-0"
            >
              <Truck className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.nav.transport}</span>
            </button>
            <button
              type="button"
              onClick={() => setTransportOpen((o) => !o)}
              aria-expanded={transportOpen}
              aria-label={
                lang === 'tr'
                  ? 'Nakliye alt menüsünü aç/kapat'
                  : 'Toggle transport submenu'
              }
              className="p-1.5 -mr-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            >
              {transportOpen ? (
                <ChevronDown className="w-4 h-4 opacity-85" />
              ) : (
                <ChevronRight className="w-4 h-4 opacity-85" />
              )}
            </button>
          </div>
          {transportOpen && (
            <div className="mt-1 space-y-0.5">
              <button
                onClick={() => handleNav('transport-monthly')}
                className={subItemClass(activeRoute === 'transport-monthly')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span className="truncate">{t.nav.transportMonthly}</span>
              </button>
              <button
                onClick={() => handleNav('transport-fuel')}
                className={subItemClass(activeRoute === 'transport-fuel')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                <span className="truncate">{t.nav.transportFuel}</span>
              </button>
              <button
                onClick={() => handleNav('transport-trio')}
                className={subItemClass(activeRoute === 'transport-trio')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="truncate">{t.nav.transportTrio}</span>
              </button>
              <button
                onClick={() => handleNav('transport-shipments')}
                className={subItemClass(activeRoute === 'transport-shipments')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
                <span className="truncate">{t.nav.transportShipments}</span>
              </button>
              <button
                onClick={() => handleNav('transport-fleet')}
                className={subItemClass(activeRoute === 'transport-fleet')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
                <span className="truncate">{t.nav.transportFleet}</span>
              </button>
              <button
                onClick={() => handleNav('transport-routes')}
                className={subItemClass(activeRoute === 'transport-routes')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
                <span className="truncate">{t.nav.transportRoutes}</span>
              </button>
            </div>
          )}
        </div>

        {/* Ödemeler */}
        {!isHidden('payments') && (
          <button
            onClick={() => handleNav('payments')}
            className={navItemClass(activeRoute === 'payments')}
          >
            <span className="flex items-center gap-3">
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>{t.nav.payments}</span>
            </span>
          </button>
        )}

        {/* Personel */}
        {!isHidden('personnel') && (
          <button
            onClick={() => handleNav('personnel')}
            className={navItemClass(activeRoute === 'personnel')}
          >
            <span className="flex items-center gap-3">
              <Users className="w-4 h-4 shrink-0" />
              <span>{t.nav.personnel}</span>
            </span>
          </button>
        )}

        {/* Sigorta - Muayene */}
        {!isHidden('insurance') && (
          <button
            onClick={() => handleNav('insurance')}
            className={navItemClass(activeRoute === 'insurance')}
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{t.nav.insurance}</span>
            </span>
            {complianceWarningCount > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 tabular-nums">
                {complianceWarningCount}
              </span>
            )}
          </button>
        )}

        {/* SSK - Maliye */}
        {!isHidden('tax-sgk') && (
          <button
            onClick={() => handleNav('tax-sgk')}
            className={navItemClass(activeRoute === 'tax-sgk')}
          >
            <span className="flex items-center gap-3">
              <Landmark className="w-4 h-4 shrink-0" />
              <span>{t.nav.taxSgk}</span>
            </span>
            {taxPendingCount > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-white/10 text-slate-200 tabular-nums">
                {taxPendingCount}
              </span>
            )}
          </button>
        )}

        {/* DAF Parça (Expandable) */}
        <div className="pt-0.5">
          <div className={navItemClass(isPartsActive)}>
            <button
              type="button"
              onClick={() => {
                setPartsOpen(true);
                if (!isPartsActive) handleNav('parts-filters');
              }}
              className="flex-1 flex items-center gap-3 text-left min-w-0"
            >
              <Wrench className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.nav.parts}</span>
            </button>
            <span className="flex items-center gap-1 shrink-0">
              {lowStockCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-500/25 text-red-200 border border-red-400/30 tabular-nums">
                  {lowStockCount}
                </span>
              )}
              <button
                type="button"
                onClick={() => setPartsOpen((o) => !o)}
                aria-expanded={partsOpen}
                aria-label={
                  lang === 'tr'
                    ? 'DAF Parça alt menüsünü aç/kapat'
                    : 'Toggle parts submenu'
                }
                className="p-1.5 -mr-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                {partsOpen ? (
                  <ChevronDown className="w-4 h-4 opacity-85" />
                ) : (
                  <ChevronRight className="w-4 h-4 opacity-85" />
                )}
              </button>
            </span>
          </div>
          {partsOpen && (
            <div className="mt-1 space-y-0.5">
              <button
                onClick={() => handleNav('parts-filters')}
                className={subItemClass(activeRoute === 'parts-filters')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
                <span className="truncate">{t.nav.partsFilters}</span>
              </button>
              <button
                onClick={() => handleNav('parts-mechanical')}
                className={subItemClass(activeRoute === 'parts-mechanical')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
                <span className="truncate">{t.nav.partsMechanical}</span>
              </button>
              <button
                onClick={() => handleNav('parts-requests')}
                className={subItemClass(activeRoute === 'parts-requests')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75" />
                <span className="truncate">{t.nav.partsRequests}</span>
              </button>
            </div>
          )}
        </div>

        {/* Özel Kategoriler (Dynamic Custom Categories) */}
        {customCategories.length > 0 && (
          <div className="pt-2 border-t border-white/10 mt-2 space-y-1">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {lang === 'tr' ? 'Özel Kategoriler' : 'Custom Categories'}
            </div>
            {customCategories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => handleNav(`custom:${cat.id}`)}
                className={navItemClass(activeRoute === `custom:${cat.id}`)}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Table2 className="w-4 h-4 shrink-0 text-sky-300" />
                  <span className="truncate">{cat.name}</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-white/10 text-slate-200 tabular-nums shrink-0">
                  {cat.rows.length}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Veri Yükleme & AI */}
        <div className="pt-2 border-t border-white/10 mt-2 space-y-1">
          <button
            onClick={() => handleNav('data-hub')}
            className={navItemClass(activeRoute === 'data-hub')}
          >
            <span className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{t.nav.dataHub}</span>
            </span>
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              AI
            </span>
          </button>

          {/* Ayarlar */}
          <button
            onClick={() => handleNav('settings')}
            className={navItemClass(activeRoute === 'settings')}
          >
            <span className="flex items-center gap-3">
              <Settings className="w-4 h-4 shrink-0" />
              <span>{t.nav.settings}</span>
            </span>
          </button>
        </div>
      </nav>

      {/* Bottom Operational Status Pill & Logout */}
      <div className="p-3 border-t border-white/10 bg-[#061228] space-y-2">
        <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-white">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#C41E3A]" />
              {t.sidebarFooterTitle}
            </span>
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </div>
          <p className="mt-1 text-[11.5px] text-slate-300 tabular-nums">
            {lang === 'tr'
              ? `${activeTrucksCount} / ${totalTrucksCount} Çekici Aktif`
              : `${activeTrucksCount} / ${totalTrucksCount} Tractors Active`}
          </p>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-[#C41E3A] text-slate-200 hover:text-white border border-white/10 text-xs font-semibold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.logout}</span>
        </button>
      </div>
    </SidebarShell>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <div className="hidden lg:block shrink-0 h-screen sticky top-0 z-30">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="asav-backdrop-in fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="asav-slide-left-in relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
