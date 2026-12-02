import React, { useMemo, useState } from 'react';
import {
  Truck,
  Wrench,
  ArrowRight,
  Activity,
  Wallet,
  ShieldAlert,
  Fuel,
  AlertCircle,
  AlertTriangle,
  Info,
  Clock,
  Plus,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import {
  ComplianceItem,
  DispatchScheduleItem,
  MonthlyPerfPoint,
  NavRoute,
  OperationalAlert,
  PartRequest,
  PaymentItem,
  Shipment,
  ShipmentStatus,
  SparePart,
  Vehicle,
} from '../types';
import { formatTry, useLanguage } from '../i18n/translations';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';

interface DashboardViewProps {
  shipments: Shipment[];
  vehicles: Vehicle[];
  parts: SparePart[];
  partRequests: PartRequest[];
  payments: PaymentItem[];
  compliance: ComplianceItem[];
  alerts: OperationalAlert[];
  monthlyPerf: MonthlyPerfPoint[];
  schedule: DispatchScheduleItem[];
  warningDaysThreshold?: number;
  fleetImageUrl?: string;
  partsImageUrl?: string;
  onNavigate: (route: NavRoute) => void;
  onSelectShipment: (shipment: Shipment) => void;
  onOpenNewShipment: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  shipments,
  vehicles,
  parts,
  partRequests,
  payments,
  compliance,
  alerts,
  monthlyPerf,
  schedule,
  warningDaysThreshold = 15,
  fleetImageUrl,
  partsImageUrl,
  onNavigate,
  onSelectShipment,
  onOpenNewShipment,
}) => {
  const { lang, t } = useLanguage();
  const [chartTab, setChartTab] = useState<'revenue' | 'expenses'>('revenue');
  const [shipmentFilter, setShipmentFilter] = useState<'all' | ShipmentStatus>('all');

  const activeShipmentsCount = useMemo(
    () => shipments.filter((s) => s.status !== 'delivered').length,
    [shipments]
  );
  const delayedOrCustomsCount = useMemo(
    () => shipments.filter((s) => s.status === 'delayed' || s.status === 'customs').length,
    [shipments]
  );
  const onRoadCount = useMemo(
    () => vehicles.filter((v) => v.status === 'on_road').length,
    [vehicles]
  );
  const loadingCount = useMemo(
    () => vehicles.filter((v) => v.status === 'loading').length,
    [vehicles]
  );
  const maintCount = useMemo(
    () => vehicles.filter((v) => v.status === 'maintenance').length,
    [vehicles]
  );
  const idleCount = useMemo(
    () => vehicles.filter((v) => v.status === 'idle').length,
    [vehicles]
  );
  const delayedCount = useMemo(
    () => shipments.filter((s) => s.status === 'delayed').length,
    [shipments]
  );
  const onTimeRateLabel = useMemo(() => {
    if (shipments.length === 0) return '—';
    const pct = ((shipments.length - delayedCount) / shipments.length) * 100;
    return `${pct.toFixed(1).replace('.', ',')}%`;
  }, [shipments.length, delayedCount]);

  const fleetUtilPct = useMemo(() => {
    if (vehicles.length === 0) return '0%';
    return `${Math.round(((onRoadCount + loadingCount) / vehicles.length) * 100)}%`;
  }, [vehicles.length, onRoadCount, loadingCount]);

  const avgFuelSub = useMemo(() => {
    if (vehicles.length === 0) {
      return lang === 'tr' ? 'Filo ort. — L / 100 km' : 'Fleet avg — L / 100 km';
    }
    const avg = vehicles.reduce((acc, v) => acc + v.fuelAvgL100, 0) / vehicles.length;
    const formatted = avg.toFixed(1).replace('.', ',');
    return lang === 'tr'
      ? `Filo ort. ${formatted} L / 100 km`
      : `Fleet avg ${avg.toFixed(1)} L / 100 km`;
  }, [vehicles, lang]);

  const criticalPartsCount = useMemo(
    () => parts.filter((p) => p.stock <= p.minStock).length,
    [parts]
  );
  const openTicketsCount = useMemo(
    () => partRequests.filter((r) => r.status !== 'completed').length,
    [partRequests]
  );
  const totalPartsValue = useMemo(
    () => parts.reduce((acc, p) => acc + p.stock * p.unitPriceTry, 0),
    [parts]
  );
  const pendingReceivables = useMemo(
    () =>
      payments
        .filter((p) => p.direction === 'receivable' && p.status !== 'paid')
        .reduce((acc, p) => acc + p.amountTry, 0),
    [payments]
  );
  const displayRevenue = useMemo(() => {
    const totalReceivables = payments
      .filter((p) => p.direction === 'receivable')
      .reduce((a, b) => a + b.amountTry, 0);
    const totalFreight = shipments.reduce((a, b) => a + b.freightAmountTry, 0);
    return totalReceivables > 0 ? totalReceivables : totalFreight;
  }, [payments, shipments]);
  const expiringComplianceCount = useMemo(
    () => compliance.filter((c) => c.daysRemaining <= warningDaysThreshold).length,
    [compliance, warningDaysThreshold]
  );

  const fleetPieData = useMemo(() => {
    return [
      { name: t.status.on_road, value: onRoadCount, color: '#0B2147' },
      { name: t.status.loading, value: loadingCount, color: '#2563EB' },
      { name: t.status.maintenance, value: maintCount, color: '#C41E3A' },
      { name: t.status.idle, value: idleCount, color: '#94A3B8' },
    ];
  }, [onRoadCount, loadingCount, maintCount, idleCount, t]);

  const filteredShipments = useMemo(() => {
    if (shipmentFilter === 'all') return shipments.slice(0, 6);
    return shipments.filter((s) => s.status === shipmentFilter);
  }, [shipments, shipmentFilter]);

  const chartData = useMemo(() => {
    if (monthlyPerf.length > 0) {
      return monthlyPerf.map((m) => ({
        name: lang === 'tr' ? m.monthTr : m.monthEn,
        revenue: m.revenueTryK,
        fuel: m.fuelCostTryK,
        maint: m.maintenanceCostTryK,
        trips: m.trips,
      }));
    }
    if (payments.length > 0 || shipments.length > 0) {
      const monthLabel = new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', {
        month: 'short',
      });
      const totalIncomeTry =
        payments.filter((p) => p.direction === 'receivable').reduce((a, b) => a + b.amountTry, 0) ||
        shipments.reduce((a, b) => a + b.freightAmountTry, 0);
      const fuelTry = payments
        .filter((p) => p.category === 'fuel')
        .reduce((a, b) => a + b.amountTry, 0);
      const maintTry = payments
        .filter((p) => p.category === 'maintenance' || p.category === 'parts_supply')
        .reduce((a, b) => a + b.amountTry, 0);
      return [
        {
          name: monthLabel,
          revenue: Math.round(totalIncomeTry / 1000),
          fuel: Math.round(fuelTry / 1000),
          maint: Math.round(maintTry / 1000),
          trips: shipments.length,
        },
      ];
    }
    return [];
  }, [monthlyPerf, payments, shipments, lang]);

  return (
    <div className="space-y-6">
      {/* Row 1: Two Signature Domain Operational Cards (Wireframe Image 2: [ Nakliye ] & [ Yedek Parça ]) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Nakliye Card */}
        <div className="relative rounded-2xl overflow-hidden bg-[#0B2147] text-white shadow-lg border border-slate-800/40 min-h-[228px] flex flex-col justify-between">
          {fleetImageUrl && (
            <img
              src={fleetImageUrl}
              alt="ASAV Fleet Operations"
              className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#071633] via-[#0B2147]/92 to-[#0B2147]/25" />

          <div className="relative z-10 p-5 sm:p-6 flex flex-col h-full justify-between gap-4">
            <div className="max-w-md">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C41E3A] text-[10.5px] font-bold tracking-wider uppercase">
                <Truck className="w-3.5 h-3.5" />
                {t.dashboard.transportCardBadge}
              </span>
              <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight">
                {t.dashboard.transportCardTitle}
              </h2>
              <p className="mt-1 text-xs sm:text-[13px] text-slate-200/90 leading-relaxed">
                {t.dashboard.transportCardDesc}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/15">
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.activeTrips}</div>
                <div className="text-lg font-extrabold tabular-nums">{activeShipmentsCount}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.activeTrucks}</div>
                <div className="text-lg font-extrabold tabular-nums">
                  {onRoadCount} / {vehicles.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.onTimeRate}</div>
                <div className="text-lg font-extrabold text-emerald-300 tabular-nums">
                  {onTimeRateLabel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.delayedCount}</div>
                <div className="text-lg font-extrabold text-amber-300 tabular-nums">
                  {delayedOrCustomsCount}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onNavigate('transport-shipments')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C41E3A] hover:bg-[#A81B33] text-xs font-bold transition-colors shadow"
              >
                {t.dashboard.goShipments}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('transport-fleet')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold backdrop-blur-sm transition-colors"
              >
                {t.dashboard.goFleet}
              </button>
              <button
                onClick={() => onNavigate('transport-routes')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold backdrop-blur-sm transition-colors"
              >
                {t.dashboard.goRoutes}
              </button>
            </div>
          </div>
        </div>

        {/* DAF Yedek Parça Card */}
        <div className="relative rounded-2xl overflow-hidden bg-[#131C2E] text-white shadow-lg border border-slate-800/40 min-h-[228px] flex flex-col justify-between">
          {partsImageUrl && (
            <img
              src={partsImageUrl}
              alt="ASAV DAF Spare Parts and Filters"
              className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B162C] via-[#122240]/92 to-[#122240]/30" />

          <div className="relative z-10 p-5 sm:p-6 flex flex-col h-full justify-between gap-4">
            <div className="max-w-md">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 border border-white/20 text-[10.5px] font-bold tracking-wider uppercase">
                <Wrench className="w-3.5 h-3.5 text-[#F87171]" />
                {t.dashboard.partsCardBadge}
              </span>
              <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight">
                {t.dashboard.partsCardTitle}
              </h2>
              <p className="mt-1 text-xs sm:text-[13px] text-slate-200/90 leading-relaxed">
                {t.dashboard.partsCardDesc}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/15">
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.totalSkus}</div>
                <div className="text-lg font-extrabold tabular-nums">{parts.length}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.criticalStock}</div>
                <div className="text-lg font-extrabold text-red-300 tabular-nums">
                  {criticalPartsCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.openTickets}</div>
                <div className="text-lg font-extrabold text-amber-300 tabular-nums">
                  {openTicketsCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">{t.dashboard.stockValue}</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {formatTry(totalPartsValue)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onNavigate('parts-filters')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C41E3A] hover:bg-[#A81B33] text-xs font-bold transition-colors shadow"
              >
                {t.dashboard.goFilters}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('parts-mechanical')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold backdrop-blur-sm transition-colors"
              >
                {t.dashboard.goMechanical}
              </button>
              <button
                onClick={() => onNavigate('parts-requests')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold backdrop-blur-sm transition-colors"
              >
                {t.dashboard.goRequests}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: 4 Executive KPI Cards (2x2 on Mobile) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title={t.dashboard.kpiFleetTitle}
          value={fleetUtilPct}
          subtitle={
            lang === 'tr'
              ? `${onRoadCount} yolda · ${loadingCount} yüklemede · ${maintCount} bakımda · ${idleCount} garajda`
              : `${onRoadCount} on road · ${loadingCount} loading · ${maintCount} workshop · ${idleCount} ready`
          }
          icon={Activity}
          accent="navy"
        />
        <KpiCard
          title={t.dashboard.kpiRevenueTitle}
          value={formatTry(displayRevenue)}
          subtitle={
            lang === 'tr'
              ? `Bekleyen tahsilat: ${formatTry(pendingReceivables)}`
              : `Pending collection: ${formatTry(pendingReceivables)}`
          }
          icon={Wallet}
          accent="emerald"
        />
        <KpiCard
          title={t.dashboard.kpiComplianceTitle}
          value={`${expiringComplianceCount}`}
          subtitle={
            lang === 'tr'
              ? `${warningDaysThreshold} gün içinde yenilenecek evrak`
              : `Documents expiring within ${warningDaysThreshold} days`
          }
          icon={ShieldAlert}
          accent="crimson"
        />
        <KpiCard
          title={t.dashboard.kpiFuelTitle}
          value={onTimeRateLabel}
          subtitle={avgFuelSub}
          icon={Fuel}
          accent="amber"
        />
      </div>

      {/* Row 3: Performance Chart (8 cols) + Operational Alerts (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Chart Card */}
        <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200/90 shadow-sm p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.dashboard.chartTitle}</h3>
              <p className="text-xs text-slate-500">
                {lang === 'tr' ? 'Son 6 aylık filo geliri (₺ Bin) ve gider dağılımı' : '6-month freight revenue (₺K) & operating expenses'}
              </p>
            </div>
            <div className="flex items-center bg-slate-100 rounded-lg p-1 border border-slate-200">
              <button
                onClick={() => setChartTab('revenue')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  chartTab === 'revenue'
                    ? 'bg-[#0B2147] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.dashboard.chartTabRevenue}
              </button>
              <button
                onClick={() => setChartTab('expenses')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  chartTab === 'expenses'
                    ? 'bg-[#A81B33] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.dashboard.chartTabExpenses}
              </button>
            </div>
          </div>

          <div className="h-[265px] w-full">
            {chartData.length === 0 ? (
              <div className="h-full w-full rounded-xl border border-dashed border-slate-200 bg-slate-50/60 flex items-center justify-center p-6 text-center text-xs text-slate-500">
                {lang === 'tr'
                  ? 'Henüz performans verisi yok. Sefer ve ödeme kayıtları eklendikçe grafik otomatik oluşacaktır.'
                  : 'No performance data yet. Charts will populate automatically as shipments and payments are added.'}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartTab === 'revenue' ? (
                  <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="navyGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0B2147" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0B2147" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name={lang === 'tr' ? 'Navlun Geliri (₺ Bin)' : 'Freight Revenue (₺K)'}
                      stroke="#0B2147"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#navyGrad)"
                    />
                  </AreaChart>
                ) : (
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="fuel"
                      name={lang === 'tr' ? 'Akaryakıt (₺ Bin)' : 'Diesel Fuel (₺K)'}
                      fill="#0B2147"
                      radius={[5, 5, 0, 0]}
                    />
                    <Bar
                      dataKey="maint"
                      name={lang === 'tr' ? 'Bakım & Parça (₺ Bin)' : 'Maintenance & Parts (₺K)'}
                      fill="#C41E3A"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Critical Operational Alerts */}
        <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200/90 shadow-sm p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-slate-900">{t.dashboard.alertsTitle}</h3>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-[#A81B33] border border-red-200 tabular-nums">
              {alerts.length}
            </span>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[272px] pr-1">
            {alerts.length === 0 ? (
              <div className="h-full min-h-[180px] flex items-center justify-center text-center text-xs text-slate-400">
                {lang === 'tr' ? 'Aktif uyarı bulunmuyor.' : 'No active alerts.'}
              </div>
            ) : (
              alerts.map((al) => (
                <div
                  key={al.id}
                  className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start gap-2.5">
                    {al.severity === 'critical' ? (
                      <AlertCircle className="w-4 h-4 text-[#C41E3A] shrink-0 mt-0.5" />
                    ) : al.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
                          {lang === 'tr'
                            ? al.domain
                            : al.domain === 'Sigorta - Muayene'
                            ? t.nav.insurance
                            : al.domain === 'DAF Parça'
                            ? t.nav.parts
                            : al.domain === 'Nakliye İşlemleri'
                            ? t.nav.transport
                            : al.domain === 'SSK - Maliye'
                            ? t.nav.taxSgk
                            : t.nav.payments}
                        </span>
                        <span className="text-[10.5px] text-slate-400">
                          {lang === 'tr'
                            ? al.timestamp
                            : al.timestamp.replace('dk önce', 'm ago').replace('sa önce', 'h ago')}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 mt-0.5">
                        {lang === 'tr' ? al.titleTr : al.titleEn}
                      </p>
                      <p className="text-[11.5px] text-slate-600 mt-0.5 leading-snug">
                        {lang === 'tr' ? al.detailTr : al.detailEn}
                      </p>
                      <button
                        onClick={() => onNavigate(al.targetRoute)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B2147] hover:text-[#A81B33]"
                      >
                        {t.dashboard.viewModule}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Active Shipments Table (8 cols) + Fleet Breakdown & Today's Schedule (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Active Shipments Table */}
        <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {t.dashboard.activeShipmentsTitle}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {(['all', 'in_transit', 'customs', 'delayed', 'loading'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setShipmentFilter(st)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                      shipmentFilter === st
                        ? 'bg-[#0B2147] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'all' ? t.dashboard.allStatuses : t.status[st]}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={onOpenNewShipment}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A81B33] hover:bg-[#8E1529] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.dashboard.newShipmentBtn}
            </button>
          </div>

          {/* Mobile Native Shipment Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredShipments.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {lang === 'tr' ? 'Henüz kayıtlı sefer bulunmuyor.' : 'No shipments recorded yet.'}
              </div>
            ) : (
              filteredShipments.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectShipment(s)}
                  className="w-full text-left p-4 hover:bg-slate-50 active:bg-slate-100 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0B2147]">{s.id}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#A81B33] shrink-0" />
                    <span className="truncate">
                      {s.origin} → {s.destination}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      <strong className="text-slate-800">{s.plate}</strong> · {s.driverName}
                    </span>
                    <span className="tabular-nums font-medium">{s.eta}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          s.status === 'delayed'
                            ? 'bg-[#C41E3A]'
                            : s.status === 'delivered'
                            ? 'bg-emerald-500'
                            : 'bg-[#0B2147]'
                        }`}
                        style={{ width: `${s.progressPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                      %{s.progressPct}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t.tables.shipmentId}</th>
                  <th className="py-3 px-4">{t.tables.vehicleDriver}</th>
                  <th className="py-3 px-4">{t.tables.route}</th>
                  <th className="py-3 px-4">{t.tables.progress}</th>
                  <th className="py-3 px-4">{t.tables.eta}</th>
                  <th className="py-3 px-4">{t.tables.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredShipments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-400">
                      {lang === 'tr' ? 'Henüz kayıtlı sefer bulunmuyor.' : 'No shipments recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredShipments.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => onSelectShipment(s)}
                      className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#0B2147] whitespace-nowrap">
                        {s.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{s.plate}</div>
                        <div className="text-[11px] text-slate-500">{s.driverName}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#A81B33] shrink-0" />
                          <span>
                            {s.origin} → {s.destination}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {s.cargo} · {s.weightTons} t
                        </div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[110px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                s.status === 'delayed'
                                  ? 'bg-[#C41E3A]'
                                  : s.status === 'delivered'
                                  ? 'bg-emerald-500'
                                  : 'bg-[#0B2147]'
                              }`}
                              style={{ width: `${s.progressPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                            %{s.progressPct}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700 tabular-nums whitespace-nowrap">
                        {s.eta}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Fleet Distribution + Today's Dispatch Timeline */}
        <div className="xl:col-span-4 space-y-5">
          {/* Fleet Donut */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              {t.dashboard.fleetDistribution}
            </h3>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-32 h-32 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={
                        vehicles.length === 0
                          ? [{ name: 'empty', value: 1, color: '#E2E8F0' }]
                          : fleetPieData
                      }
                      dataKey="value"
                      innerRadius={34}
                      outerRadius={54}
                      paddingAngle={vehicles.length === 0 ? 0 : 3}
                    >
                      {(vehicles.length === 0
                        ? [{ name: 'empty', value: 1, color: '#E2E8F0' }]
                        : fleetPieData
                      ).map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2">
                {fleetPieData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Today's Dispatch Schedule */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">{t.dashboard.todaySchedule}</h3>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>
            <div className="space-y-3">
              {schedule.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  {lang === 'tr'
                    ? 'Bugün için planlı sevkiyat kaydı yok.'
                    : 'No scheduled dispatches for today.'}
                </div>
              ) : (
                schedule.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 pb-2.5 border-b last:border-b-0 last:pb-0 border-slate-100"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-1 rounded bg-slate-100 font-mono text-[11px] font-bold text-[#0B2147]">
                        {item.time}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {item.plate} · {item.route}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.driver} · {item.bay}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
