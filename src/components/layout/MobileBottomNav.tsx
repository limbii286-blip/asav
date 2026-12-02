import React from 'react';
import { Home, Truck, Radio, CreditCard, LayoutGrid } from 'lucide-react';
import { NavRoute } from '../../types';
import { useLanguage } from '../../i18n/translations';

interface MobileBottomNavProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeRoute,
  onNavigate,
  onOpenMenu,
}) => {
  const { lang } = useLanguage();

  const isTransportTab =
    activeRoute === 'transport-monthly' ||
    activeRoute === 'transport-fuel' ||
    activeRoute === 'transport-shipments' ||
    activeRoute === 'transport-fleet' ||
    activeRoute === 'transport-routes';

  const isMenuTab =
    activeRoute === 'personnel' ||
    activeRoute === 'insurance' ||
    activeRoute === 'tax-sgk' ||
    activeRoute.startsWith('parts-') ||
    activeRoute === 'data-hub' ||
    activeRoute.startsWith('custom:') ||
    activeRoute === 'settings';

  const items: Array<{
    id: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    active: boolean;
    dot?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: lang === 'tr' ? 'Ana Sayfa' : 'Home',
      icon: Home,
      active: activeRoute === 'dashboard',
      onClick: () => onNavigate('dashboard'),
    },
    {
      id: 'transport',
      label: lang === 'tr' ? 'Nakliye' : 'Trips',
      icon: Truck,
      active: isTransportTab,
      onClick: () => onNavigate('transport-monthly'),
    },
    {
      id: 'trio',
      label: 'Trio GPS',
      icon: Radio,
      active: activeRoute === 'transport-trio',
      dot: true,
      onClick: () => onNavigate('transport-trio'),
    },
    {
      id: 'payments',
      label: lang === 'tr' ? 'Ödemeler' : 'Payments',
      icon: CreditCard,
      active: activeRoute === 'payments',
      onClick: () => onNavigate('payments'),
    },
    {
      id: 'menu',
      label: lang === 'tr' ? 'Menü' : 'Menu',
      icon: LayoutGrid,
      active: isMenuTab,
      onClick: onOpenMenu,
    },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(11,33,71,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${
                item.active ? 'text-[#0B2147] font-bold' : 'text-slate-500 font-medium'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#C41E3A]" />
              )}
              <span className="relative">
                <Icon className="w-5 h-5" />
                {item.dot && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                )}
              </span>
              <span className="text-[10.5px] leading-none truncate max-w-[68px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
