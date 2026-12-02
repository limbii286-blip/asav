import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  accent?: 'navy' | 'crimson' | 'emerald' | 'amber';
  trend?: string;
}

const accentStyles = {
  navy: {
    bar: 'bg-[#0B2147]',
    iconBg: 'bg-[#0B2147]/10 text-[#0B2147]',
  },
  crimson: {
    bar: 'bg-[#A81B33]',
    iconBg: 'bg-[#A81B33]/10 text-[#A81B33]',
  },
  emerald: {
    bar: 'bg-emerald-600',
    iconBg: 'bg-emerald-50 text-emerald-700',
  },
  amber: {
    bar: 'bg-amber-500',
    iconBg: 'bg-amber-50 text-amber-700',
  },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'navy',
  trend,
}) => {
  const styles = accentStyles[accent];

  return (
    <div className="relative bg-white rounded-xl border border-slate-200/90 shadow-sm p-3.5 sm:p-5 overflow-hidden hover:shadow-md transition-shadow">
      <div className={`absolute top-0 left-0 right-0 h-1 ${styles.bar}`} />
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 leading-snug">
            {title}
          </p>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
            <span className="text-base sm:text-xl font-extrabold text-slate-900 tabular-nums tracking-tight break-words">
              {value}
            </span>
            {trend && (
              <span className="text-[10px] sm:text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                {trend}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 leading-snug">{subtitle}</p>
        </div>
        <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </div>
    </div>
  );
};
