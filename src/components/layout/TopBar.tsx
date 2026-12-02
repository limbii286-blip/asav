import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  X,
  CornerDownLeft,
  ArrowRight,
  Layers,
  Truck,
  Wallet,
  Users,
  ShieldCheck,
  Landmark,
  Wrench,
  Database,
} from 'lucide-react';
import {
  CategoryLabelOverrides,
  ComplianceItem,
  CustomCategory,
  NavRoute,
  OperationalAlert,
  PaymentItem,
  Personnel,
  Shipment,
  SparePart,
  TaxSgkItem,
  Vehicle,
} from '../../types';
import { useLanguage } from '../../i18n/translations';

interface TopBarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenMobileMenu: () => void;
  alerts: OperationalAlert[];
  shipments: Shipment[];
  vehicles: Vehicle[];
  parts: SparePart[];
  payments?: PaymentItem[];
  personnel?: Personnel[];
  compliance?: ComplianceItem[];
  taxSgk?: TaxSgkItem[];
  customCategories?: CustomCategory[];
  categoryLabels?: CategoryLabelOverrides;
  managerName: string;
  managerRole: string;
  saveState: 'idle' | 'saving' | 'saved';
  lastSavedAt: string;
  onExportFullExcel: () => void;
  onLogout: () => void;
}

interface SearchResultItem {
  id: string;
  categoryLabel: string;
  label: string;
  sub: string;
  route: NavRoute;
  kind: 'module' | 'shipment' | 'vehicle' | 'payment' | 'personnel' | 'compliance' | 'tax' | 'part' | 'custom';
}

export const TopBar: React.FC<TopBarProps> = ({
  activeRoute,
  onNavigate,
  onOpenMobileMenu,
  alerts,
  shipments,
  vehicles,
  parts,
  payments = [],
  personnel = [],
  compliance = [],
  taxSgk = [],
  customCategories = [],
  categoryLabels = {},
  managerName,
  managerRole,
  saveState,
  lastSavedAt,
  onExportFullExcel,
  onLogout,
}) => {
  const { lang, setLang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readAll, setReadAll] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Close notifications on outside click / Escape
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

  // Global Cmd+K / Ctrl+K shortcut to toggle Global Search Modal
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  // Auto-focus search input when modal opens & reset selection
  useEffect(() => {
    if (!searchOpen) return;
    setActiveIndex(0);
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [searchOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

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

  const getLabel = (routeKey: string, fallback: string) =>
    (categoryLabels && categoryLabels[routeKey]) || fallback;

  const routeTitle = useMemo(() => {
    if (activeRoute.startsWith('custom:')) {
      const id = activeRoute.slice('custom:'.length);
      const found = customCategories.find((c) => c.id === id);
      return found ? found.name : lang === 'tr' ? 'Özel Kategori' : 'Custom Category';
    }
    const map: Record<string, string> = {
      dashboard: t.nav.dashboard,
      'transport-monthly': `${t.nav.transport} / ${getLabel('transport-monthly', t.nav.transportMonthly)}`,
      'transport-fuel': `${t.nav.transport} / ${getLabel('transport-fuel', t.nav.transportFuel)}`,
      'transport-shipments': `${t.nav.transport} / ${getLabel('transport-shipments', t.nav.transportShipments)}`,
      'transport-fleet': `${t.nav.transport} / ${getLabel('transport-fleet', t.nav.transportFleet)}`,
      'transport-routes': `${t.nav.transport} / ${getLabel('transport-routes', t.nav.transportRoutes)}`,
      'transport-trio': `${t.nav.transport} / ${getLabel('transport-trio', t.nav.transportTrio)}`,
      payments: getLabel('payments', t.nav.payments),
      personnel: getLabel('personnel', t.nav.personnel),
      insurance: getLabel('insurance', t.nav.insurance),
      'tax-sgk': getLabel('tax-sgk', t.nav.taxSgk),
      'parts-filters': `${t.nav.parts} / ${getLabel('parts-filters', t.nav.partsFilters)}`,
      'parts-mechanical': `${t.nav.parts} / ${getLabel('parts-mechanical', t.nav.partsMechanical)}`,
      'parts-requests': `${t.nav.parts} / ${getLabel('parts-requests', t.nav.partsRequests)}`,
      'data-hub': t.nav.dataHub,
      settings: t.nav.settings,
    };
    return map[activeRoute] || t.nav.dashboard;
  }, [activeRoute, t, customCategories, categoryLabels, lang]);

  const moduleEntries = useMemo<SearchResultItem[]>(() => {
    const modCat = lang === 'tr' ? 'Modül' : 'Module';
    const customCat = lang === 'tr' ? 'Özel Kategori' : 'Custom Category';
    const base: SearchResultItem[] = [
      {
        id: 'mod-dashboard',
        categoryLabel: modCat,
        label: t.nav.dashboard,
        sub: lang === 'tr' ? 'Yönetici Özeti, KPI ve Canlı Durum' : 'Executive Summary & Live KPIs',
        route: 'dashboard',
        kind: 'module',
      },
      {
        id: 'mod-monthly',
        categoryLabel: modCat,
        label: getLabel('transport-monthly', t.nav.transportMonthly),
        sub: lang === 'tr' ? 'Yönetim Özeti, Araç Sayfaları & Firmalar Rehberi' : 'Monthly Summary & Vehicle Sheets',
        route: 'transport-monthly',
        kind: 'shipment',
      },
      {
        id: 'mod-fuel',
        categoryLabel: modCat,
        label: getLabel('transport-fuel', t.nav.transportFuel),
        sub: lang === 'tr' ? 'Yakıt (Petrol) Giderleri & KM Analizi' : 'Fuel Spend & KM Analysis',
        route: 'transport-fuel',
        kind: 'vehicle',
      },
      {
        id: 'mod-shipments',
        categoryLabel: modCat,
        label: getLabel('transport-shipments', t.nav.transportShipments),
        sub: `${t.nav.transport} · ${shipments.length} ${lang === 'tr' ? 'kayıt' : 'records'}`,
        route: 'transport-shipments',
        kind: 'shipment',
      },
      {
        id: 'mod-fleet',
        categoryLabel: modCat,
        label: getLabel('transport-fleet', t.nav.transportFleet),
        sub: `${t.nav.transport} · ${vehicles.length} ${lang === 'tr' ? 'araç' : 'vehicles'}`,
        route: 'transport-fleet',
        kind: 'vehicle',
      },
      {
        id: 'mod-routes',
        categoryLabel: modCat,
        label: getLabel('transport-routes', t.nav.transportRoutes),
        sub: t.nav.transport,
        route: 'transport-routes',
        kind: 'module',
      },
      {
        id: 'mod-trio',
        categoryLabel: modCat,
        label: getLabel('transport-trio', t.nav.transportTrio),
        sub: lang === 'tr' ? 'Canlı Araç Takip Haritası' : 'Live Vehicle Telemetry Map',
        route: 'transport-trio',
        kind: 'vehicle',
      },
      {
        id: 'mod-payments',
        categoryLabel: modCat,
        label: getLabel('payments', t.nav.payments),
        sub: `${payments.length} ${lang === 'tr' ? 'kayıt' : 'records'}`,
        route: 'payments',
        kind: 'payment',
      },
      {
        id: 'mod-personnel',
        categoryLabel: modCat,
        label: getLabel('personnel', t.nav.personnel),
        sub: `${personnel.length} ${lang === 'tr' ? 'kayıt' : 'records'}`,
        route: 'personnel',
        kind: 'personnel',
      },
      {
        id: 'mod-insurance',
        categoryLabel: modCat,
        label: getLabel('insurance', t.nav.insurance),
        sub: `${compliance.length} ${lang === 'tr' ? 'kayıt' : 'records'}`,
        route: 'insurance',
        kind: 'compliance',
      },
      {
        id: 'mod-tax',
        categoryLabel: modCat,
        label: getLabel('tax-sgk', t.nav.taxSgk),
        sub: `${taxSgk.length} ${lang === 'tr' ? 'kayıt' : 'records'}`,
        route: 'tax-sgk',
        kind: 'tax',
      },
      {
        id: 'mod-parts-filters',
        categoryLabel: modCat,
        label: getLabel('parts-filters', t.nav.partsFilters),
        sub: `${t.nav.parts} · ${parts.length} ${lang === 'tr' ? 'parça' : 'parts'}`,
        route: 'parts-filters',
        kind: 'part',
      },
      {
        id: 'mod-parts-mech',
        categoryLabel: modCat,
        label: getLabel('parts-mechanical', t.nav.partsMechanical),
        sub: t.nav.parts,
        route: 'parts-mechanical',
        kind: 'part',
      },
      {
        id: 'mod-parts-req',
        categoryLabel: modCat,
        label: getLabel('parts-requests', t.nav.partsRequests),
        sub: t.nav.parts,
        route: 'parts-requests',
        kind: 'part',
      },
      {
        id: 'mod-data-hub',
        categoryLabel: modCat,
        label: t.nav.dataHub,
        sub: lang === 'tr' ? 'Excel/CSV Yükleme & Gemini AI Sohbet' : 'Excel/CSV Upload & Gemini AI Chat',
        route: 'data-hub',
        kind: 'custom',
      },
      {
        id: 'mod-settings',
        categoryLabel: modCat,
        label: t.nav.settings,
        sub: lang === 'tr' ? 'Firma Profili ve Uyarı Eşikleri' : 'Company Profile & Thresholds',
        route: 'settings',
        kind: 'module',
      },
    ];

    customCategories.forEach((cat) => {
      base.push({
        id: `mod-custom-${cat.id}`,
        categoryLabel: customCat,
        label: cat.name,
        sub: `${cat.rows.length} ${lang === 'tr' ? 'satır' : 'rows'} · ${cat.columns.length} ${lang === 'tr' ? 'sütun' : 'cols'}`,
        route: `custom:${cat.id}`,
        kind: 'custom',
      });
    });

    return base;
  }, [
    t,
    lang,
    categoryLabels,
    customCategories,
    shipments.length,
    vehicles.length,
    payments.length,
    personnel.length,
    compliance.length,
    taxSgk.length,
    parts.length,
  ]);

  const searchResults = useMemo<SearchResultItem[]>(() => {
    const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
    const q = query.trim().toLocaleLowerCase(locale);
    if (!q) {
      return moduleEntries.slice(0, 8);
    }

    const match = (val?: string | number | null) =>
      String(val ?? '').toLocaleLowerCase(locale).includes(q);

    const results: SearchResultItem[] = [];

    // 1. Modules & Custom Categories
    moduleEntries.forEach((m) => {
      if (match(m.label) || match(m.sub)) {
        results.push(m);
      }
    });

    // 2. Shipments
    shipments.forEach((s) => {
      if (
        match(s.id) ||
        match(s.plate) ||
        match(s.driverName) ||
        match(s.origin) ||
        match(s.destination) ||
        match(s.cargo)
      ) {
        results.push({
          id: `ship-${s.id}`,
          categoryLabel: getLabel('transport-shipments', t.nav.transportShipments),
          label: `${s.id} · ${s.plate}`,
          sub: `${s.origin} → ${s.destination}${s.driverName ? ` (${s.driverName})` : ''}`,
          route: 'transport-shipments',
          kind: 'shipment',
        });
      }
    });

    // 3. Vehicles
    vehicles.forEach((v) => {
      if (
        match(v.plate) ||
        match(v.trailerPlate) ||
        match(v.model) ||
        match(v.driverName) ||
        match(v.currentLocation)
      ) {
        results.push({
          id: `veh-${v.id}`,
          categoryLabel: getLabel('transport-fleet', t.nav.transportFleet),
          label: `${v.plate} · ${v.model}`,
          sub: v.currentLocation || v.driverName || v.assignedRoute,
          route: 'transport-fleet',
          kind: 'vehicle',
        });
      }
    });

    // 4. Payments
    payments.forEach((p) => {
      if (match(p.invoiceNo) || match(p.counterparty) || match(p.category) || match(p.status)) {
        results.push({
          id: `pay-${p.id}`,
          categoryLabel: getLabel('payments', t.nav.payments),
          label: `${p.counterparty} · ${p.invoiceNo}`,
          sub: `${p.amountTry.toLocaleString(locale)} ₺ · ${p.dueDate}`,
          route: 'payments',
          kind: 'payment',
        });
      }
    });

    // 5. Personnel
    personnel.forEach((p) => {
      if (match(p.name) || match(p.phone) || match(p.assignedPlate) || match(p.role)) {
        results.push({
          id: `pers-${p.id}`,
          categoryLabel: getLabel('personnel', t.nav.personnel),
          label: p.name,
          sub: `${p.assignedPlate || '—'} · ${p.phone}`,
          route: 'personnel',
          kind: 'personnel',
        });
      }
    });

    // 6. Compliance / Insurance
    compliance.forEach((c) => {
      if (match(c.plate) || match(c.policyNo) || match(c.provider) || match(c.type)) {
        results.push({
          id: `comp-${c.id}`,
          categoryLabel: getLabel('insurance', t.nav.insurance),
          label: `${c.plate} · ${c.type.toUpperCase()}`,
          sub: `${c.provider} · ${c.policyNo}`,
          route: 'insurance',
          kind: 'compliance',
        });
      }
    });

    // 7. Tax & SGK
    taxSgk.forEach((tx) => {
      if (match(tx.code) || match(tx.titleTr) || match(tx.titleEn) || match(tx.period)) {
        results.push({
          id: `tax-${tx.id}`,
          categoryLabel: getLabel('tax-sgk', t.nav.taxSgk),
          label: `${tx.code} · ${lang === 'tr' ? tx.titleTr : tx.titleEn}`,
          sub: `${tx.period} · ${tx.amountTry.toLocaleString(locale)} ₺`,
          route: 'tax-sgk',
          kind: 'tax',
        });
      }
    });

    // 8. Spare Parts
    parts.forEach((p) => {
      if (match(p.sku) || match(p.nameTr) || match(p.nameEn) || match(p.binLocation)) {
        results.push({
          id: `part-${p.id}`,
          categoryLabel: t.nav.parts,
          label: p.sku,
          sub: lang === 'tr' ? p.nameTr : p.nameEn,
          route: p.category === 'filter' ? 'parts-filters' : 'parts-mechanical',
          kind: 'part',
        });
      }
    });

    // 9. Custom Category Rows
    customCategories.forEach((cat) => {
      let matchedCount = 0;
      for (let i = 0; i < cat.rows.length && matchedCount < 3; i++) {
        const row = cat.rows[i];
        const vals = Object.values(row);
        if (vals.some((v) => match(v))) {
          matchedCount += 1;
          results.push({
            id: `crow-${cat.id}-${i}`,
            categoryLabel: cat.name,
            label: vals.filter(Boolean).slice(0, 2).join(' · ') || cat.name,
            sub: vals.filter(Boolean).slice(2, 5).join(' · ') || cat.name,
            route: `custom:${cat.id}`,
            kind: 'custom',
          });
        }
      }
    });

    return results.slice(0, 12);
  }, [
    query,
    lang,
    moduleEntries,
    shipments,
    vehicles,
    payments,
    personnel,
    compliance,
    taxSgk,
    parts,
    customCategories,
    t,
    categoryLabels,
  ]);

  const handleSelectResult = (item: SearchResultItem) => {
    onNavigate(item.route);
    setSearchOpen(false);
    setQuery('');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (searchResults.length > 0 ? (prev + 1) % searchResults.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        searchResults.length > 0 ? (prev - 1 + searchResults.length) % searchResults.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && searchResults[activeIndex]) {
      e.preventDefault();
      handleSelectResult(searchResults[activeIndex]);
    }
  };

  const renderKindIcon = (kind: SearchResultItem['kind']) => {
    switch (kind) {
      case 'shipment':
      case 'vehicle':
        return <Truck className="w-4 h-4 text-[#0B2147]" />;
      case 'payment':
        return <Wallet className="w-4 h-4 text-emerald-600" />;
      case 'personnel':
        return <Users className="w-4 h-4 text-blue-600" />;
      case 'compliance':
        return <ShieldCheck className="w-4 h-4 text-amber-600" />;
      case 'tax':
        return <Landmark className="w-4 h-4 text-purple-600" />;
      case 'part':
        return <Wrench className="w-4 h-4 text-slate-600" />;
      case 'custom':
        return <Database className="w-4 h-4 text-[#A81B33]" />;
      default:
        return <Layers className="w-4 h-4 text-[#0B2147]" />;
    }
  };

  const unreadCount = readAll ? 0 : alerts.length;

  return (
    <header className="h-14 sm:h-16 bg-[#0B2147] text-white border-b border-white/10 px-3 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-20 shadow-sm">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 max-w-[180px] sm:max-w-[240px] xl:max-w-[280px]">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white active:scale-95 transition-transform shrink-0"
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

      {/* Center: Global Search Trigger (Desktop / Tablet) */}
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label={t.searchPlaceholder}
        className="hidden md:flex items-center justify-between gap-2 min-w-[180px] lg:min-w-[210px] xl:min-w-[260px] max-w-md flex-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-xs text-slate-100 cursor-text transition-colors"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-slate-200 shrink-0" />
          <span className="truncate text-slate-200">
            {lang === 'tr' ? 'Portalda ara...' : 'Search portal...'}
          </span>
        </span>
        <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-white/15 text-[10px] font-mono text-slate-200 shrink-0">
          ⌘K
        </kbd>
      </button>

      {/* Right: Auto-save status, Date, Mobile Search, Excel, TR|EN, Notifications, Manager Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label={t.searchPlaceholder}
          className="md:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
        >
          <Search className="w-4 h-4" />
        </button>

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

        <div className="hidden 2xl:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-slate-100 border border-white/10">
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

      {/* Global Command Search Modal rendered in document.body */}
      {searchOpen &&
        createPortal(
          <div
            className="asav-backdrop-in fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] sm:pt-[12vh] px-3 sm:px-4"
            onClick={() => setSearchOpen(false)}
          >
            <div
              className="asav-modal-in w-full max-w-2xl bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Search Input Header */}
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                <Search className="w-4 h-4 text-[#0B2147] shrink-0 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={t.searchPlaceholder}
                  autoFocus
                  className="flex-1 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="px-2 py-1 rounded-md border border-slate-300 bg-white text-[10.5px] font-bold text-slate-600 hover:bg-slate-100"
                >
                  ESC
                </button>
              </div>

              {/* Search Results */}
              <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
                {!query.trim() && (
                  <div className="px-4 py-2 bg-slate-50/60 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    {lang === 'tr' ? 'Hızlı Modül & Kategori Erişimi' : 'Quick Module Access'}
                  </div>
                )}

                {searchResults.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    {t.noSearchResults}
                  </div>
                ) : (
                  searchResults.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelectResult(item)}
                        className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                          isActive ? 'bg-[#0B2147]/5' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            {renderKindIcon(item.kind)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#0B2147] truncate">
                                {item.label}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600 shrink-0">
                                {item.categoryLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {item.sub}
                            </div>
                          </div>
                        </div>
                        <ArrowRight
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[#0B2147]' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    );
                  })
                )}
              </div>

              {/* Footer Hints */}
              <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <CornerDownLeft className="w-3 h-3" />
                    {lang === 'tr' ? 'Aç' : 'Open'}
                  </span>
                  <span>↑↓ {lang === 'tr' ? 'Gezin' : 'Navigate'}</span>
                </div>
                <span>
                  {lang === 'tr'
                    ? 'Modüller, Plakalar, Seferler, Parçalar ve Özel Kategoriler'
                    : 'Modules, Plates, Shipments, Parts & Custom Categories'}
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
};
