import React from 'react';
import { useLanguage } from '../../i18n/translations';

type StatusKey =
  | 'in_transit'
  | 'loading'
  | 'customs'
  | 'delayed'
  | 'delivered'
  | 'on_road'
  | 'maintenance'
  | 'idle'
  | 'on_trip'
  | 'resting'
  | 'available'
  | 'on_leave'
  | 'paid'
  | 'pending'
  | 'overdue'
  | 'approved'
  | 'preparing'
  | 'installing'
  | 'completed'
  | 'departed'
  | 'scheduled';

const badgeStyles: Record<StatusKey, string> = {
  in_transit: 'bg-blue-50 text-blue-700 border-blue-200',
  on_road: 'bg-blue-50 text-blue-700 border-blue-200',
  on_trip: 'bg-blue-50 text-blue-700 border-blue-200',
  departed: 'bg-blue-50 text-blue-700 border-blue-200',
  loading: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  installing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  customs: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  preparing: 'bg-amber-50 text-amber-800 border-amber-200',
  resting: 'bg-slate-100 text-slate-700 border-slate-200',
  idle: 'bg-slate-100 text-slate-700 border-slate-200',
  scheduled: 'bg-slate-100 text-slate-700 border-slate-200',
  delayed: 'bg-red-50 text-red-700 border-red-200',
  overdue: 'bg-red-50 text-red-700 border-red-200',
  maintenance: 'bg-orange-50 text-orange-700 border-orange-200',
  on_leave: 'bg-slate-100 text-slate-600 border-slate-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  approved: 'bg-teal-50 text-teal-700 border-teal-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const StatusBadge: React.FC<{ status: StatusKey }> = ({ status }) => {
  const { t } = useLanguage();
  const label = t.status[status] || status;
  const style = badgeStyles[status] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
};
