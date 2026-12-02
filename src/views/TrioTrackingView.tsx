import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Radio,
  RefreshCw,
  Settings2,
  FileSpreadsheet,
  Search,
  Gauge,
  Fuel,
  MapPin,
  Power,
} from 'lucide-react';
import { TrioConfig, Vehicle } from '../types';
import { useLanguage } from '../i18n/translations';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { exportSheetToExcel } from '../utils/excel';

interface TrioTrackingViewProps {
  vehicles: Vehicle[];
  trioConfig: TrioConfig;
  onSyncTrio: () => Promise<void>;
  onSaveTrioConfig: (config: TrioConfig) => Promise<void>;
}

const DEFAULT_COORDS: Record<
  string,
  { lat: number; lng: number; speedKmh: number; ignition: 'on' | 'idle' | 'off'; fuelLevelPct: number }
> = {
  '54 ASV 041': { lat: 40.928, lng: 29.318, speedKmh: 84, ignition: 'on', fuelLevelPct: 78 },
  '54 ASV 108': { lat: 41.716, lng: 26.355, speedKmh: 12, ignition: 'idle', fuelLevelPct: 64 },
  '54 ASV 023': { lat: 40.799, lng: 32.198, speedKmh: 88, ignition: 'on', fuelLevelPct: 82 },
  '54 ASV 215': { lat: 36.916, lng: 34.895, speedKmh: 81, ignition: 'on', fuelLevelPct: 54 },
  '54 ASV 067': { lat: 41.958, lng: 26.648, speedKmh: 0, ignition: 'idle', fuelLevelPct: 71 },
  '54 ASV 119': { lat: 40.713, lng: 30.362, speedKmh: 0, ignition: 'idle', fuelLevelPct: 92 },
  '54 ASV 304': { lat: 43.075, lng: 25.617, speedKmh: 86, ignition: 'on', fuelLevelPct: 68 },
  '54 ASV 088': { lat: 40.757, lng: 30.402, speedKmh: 0, ignition: 'off', fuelLevelPct: 96 },
  '54 ASV 172': { lat: 40.755, lng: 30.398, speedKmh: 0, ignition: 'off', fuelLevelPct: 45 },
  '54 ASV 250': { lat: 40.756, lng: 30.404, speedKmh: 0, ignition: 'off', fuelLevelPct: 52 },
};

export function enrichVehicleTelemetry(v: Vehicle): Vehicle {
  const fallback = DEFAULT_COORDS[v.plate] || {
    lat: 40.756,
    lng: 30.401,
    speedKmh: v.status === 'on_road' ? 82 : 0,
    ignition: v.status === 'on_road' ? ('on' as const) : ('off' as const),
    fuelLevelPct: 75,
  };
  return {
    ...v,
    lat: v.lat ?? fallback.lat,
    lng: v.lng ?? fallback.lng,
    speedKmh: v.speedKmh ?? fallback.speedKmh,
    ignition: v.ignition ?? fallback.ignition,
    fuelLevelPct: v.fuelLevelPct ?? fallback.fuelLevelPct,
    lastSignalAt: v.lastSignalAt ?? '02.12 · 13:52',
  };
}

export const TrioTrackingView: React.FC<TrioTrackingViewProps> = ({
  vehicles,
  trioConfig,
  onSyncTrio,
  onSaveTrioConfig,
}) => {
  const { lang, t } = useLanguage();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  const [search, setSearch] = useState('');
  const [selectedPlate, setSelectedPlate] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cfgForm, setCfgForm] = useState<TrioConfig>(trioConfig);

  useEffect(() => {
    setCfgForm(trioConfig);
  }, [trioConfig]);

  const enriched = useMemo(() => vehicles.map(enrichVehicleTelemetry), [vehicles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enriched;
    return enriched.filter(
      (v) =>
        v.plate.toLowerCase().includes(q) ||
        v.driverName.toLowerCase().includes(q) ||
        v.currentLocation.toLowerCase().includes(q)
    );
  }, [enriched, search]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [40.75, 29.8],
      zoom: 6,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersRef.current = layer;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersRef.current;
    if (!layer) return;
    layer.clearLayers();

    filtered.forEach((v) => {
      if (typeof v.lat !== 'number' || typeof v.lng !== 'number') return;
      const color =
        v.status === 'on_road'
          ? '#0B2147'
          : v.status === 'loading'
          ? '#2563EB'
          : v.status === 'maintenance'
          ? '#C41E3A'
          : '#64748B';

      const icon = L.divIcon({
        className: 'asav-trio-marker',
        html: `<div style="display:flex;align-items:center;gap:4px;background:${color};color:#fff;padding:3px 7px;border-radius:999px;font-size:10.5px;font-weight:700;border:2px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.35);white-space:nowrap;">
          <span style="width:6px;height:6px;border-radius:50%;background:${
            v.ignition === 'on' ? '#34D399' : v.ignition === 'idle' ? '#FBBF24' : '#CBD5E1'
          };"></span>
          ${v.plate}
        </div>`,
        iconSize: [94, 24],
        iconAnchor: [47, 12],
      });

      const marker = L.marker([v.lat, v.lng], { icon });
      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;font-size:12px;min-width:190px;">
          <div style="font-weight:800;color:#0B2147;margin-bottom:4px;">${v.plate} · ${v.model}</div>
          <div><b>Şoför:</b> ${v.driverName}</div>
          <div><b>Konum:</b> ${v.currentLocation}</div>
          <div><b>Hız:</b> ${v.speedKmh} km/sa · <b>Yakıt:</b> %${v.fuelLevelPct}</div>
          <div style="margin-top:4px;color:#475569;">${v.assignedRoute}</div>
        </div>`
      );
      marker.on('click', () => setSelectedPlate(v.plate));
      marker.addTo(layer);
    });
  }, [filtered]);

  const focusVehicle = (v: Vehicle) => {
    setSelectedPlate(v.plate);
    if (mapRef.current && typeof v.lat === 'number' && typeof v.lng === 'number') {
      mapRef.current.flyTo([v.lat, v.lng], 10, { duration: 0.7 });
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncTrio();
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = () => {
    exportSheetToExcel(
      'Trio Araç Takip',
      `ASAV-Trio-Arac-Takip-${new Date().toISOString().slice(0, 10)}.xlsx`,
      filtered.map((v) => ({
        Plaka: v.plate,
        Model: v.model,
        Şoför: v.driverName,
        Durum: v.status,
        'Hız (km/sa)': v.speedKmh ?? 0,
        Kontak: v.ignition ?? 'off',
        'Yakıt (%)': v.fuelLevelPct ?? 0,
        Kilometre: v.odometerKm,
        Enlem: v.lat ?? '',
        Boylam: v.lng ?? '',
        Konum: v.currentLocation,
        Güzergâh: v.assignedRoute,
        'Son Sinyal': v.lastSignalAt ?? '',
      }))
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Control Strip */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B2147] text-white flex items-center justify-center">
            <Radio className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'tr'
                  ? 'Trio Mobil · Canlı Araç Takip & Telemetri'
                  : 'Trio Mobil · Live Fleet GPS & Telemetry'}
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  trioConfig.mode === 'live'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {trioConfig.mode === 'live'
                  ? lang === 'tr'
                    ? 'Canlı Trio API'
                    : 'Live Trio API'
                  : lang === 'tr'
                  ? 'Simülasyon Modu (API Anahtarı Eklenebilir)'
                  : 'Demo Telemetry (Ready for API Key)'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'tr'
                ? `Son senkronizasyon: ${new Date(trioConfig.lastSyncAt).toLocaleTimeString('tr-TR')} · Türkiye & Avrupa Koridoru`
                : `Last sync: ${new Date(trioConfig.lastSyncAt).toLocaleTimeString('en-US')}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2147] hover:bg-[#13346B] text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {lang === 'tr' ? 'Trio’dan Güncelle' : 'Sync Trio'}
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5" />
            {lang === 'tr' ? 'Trio API Ayarları' : 'Trio API Settings'}
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {t.exportExcel}
          </button>
        </div>
      </div>

      {/* Map + Live Vehicle List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-[460px] z-10" />
        </div>

        <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-[460px]">
          <div className="p-3.5 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'tr' ? 'Plaka, şoför veya konum...' : 'Plate, driver or location...'}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2147]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filtered.map((v) => {
              const isSelected = selectedPlate === v.plate;
              return (
                <button
                  key={v.id}
                  onClick={() => focusVehicle(v)}
                  className={`w-full text-left p-3.5 transition-colors hover:bg-slate-50 ${
                    isSelected ? 'bg-blue-50/70 border-l-4 border-[#0B2147]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-xs text-[#0B2147]">
                      {v.plate} <span className="font-normal text-slate-500">· {v.driverName}</span>
                    </div>
                    <StatusBadge status={v.status} />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#A81B33] shrink-0" />
                    <span className="truncate">{v.currentLocation}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Gauge className="w-3 h-3 text-slate-400" />
                      <strong className="text-slate-800">{v.speedKmh} km/sa</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Power
                        className={`w-3 h-3 ${
                          v.ignition === 'on'
                            ? 'text-emerald-600'
                            : v.ignition === 'idle'
                            ? 'text-amber-500'
                            : 'text-slate-400'
                        }`}
                      />
                      {v.ignition === 'on'
                        ? lang === 'tr'
                          ? 'Kontak Açık'
                          : 'Ignition On'
                        : v.ignition === 'idle'
                        ? lang === 'tr'
                          ? 'Rölanti'
                          : 'Idle'
                        : lang === 'tr'
                        ? 'Kapalı'
                        : 'Off'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Fuel className="w-3 h-3 text-slate-400" />%{v.fuelLevelPct}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Trio API Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={lang === 'tr' ? 'Trio Mobil REST API Bağlantısı' : 'Trio Mobil REST API Settings'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveTrioConfig(cfgForm);
            setSettingsOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {lang === 'tr' ? 'Çalışma Modu' : 'Connection Mode'}
            </label>
            <select
              value={cfgForm.mode}
              onChange={(e) =>
                setCfgForm({ ...cfgForm, mode: e.target.value as 'demo' | 'live' })
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            >
              <option value="demo">
                {lang === 'tr' ? 'Demo / Simülasyon Telemetri' : 'Demo / Simulated Telemetry'}
              </option>
              <option value="live">
                {lang === 'tr' ? 'Canlı Trio Mobil REST API' : 'Live Trio Mobil REST API'}
              </option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Trio API Endpoint URL</label>
            <input
              type="url"
              value={cfgForm.apiBaseUrl}
              onChange={(e) => setCfgForm({ ...cfgForm, apiBaseUrl: e.target.value })}
              placeholder="https://api.triomobil.com/v1/vehicles/locations"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Trio API Key / Bearer Token
            </label>
            <input
              type="password"
              value={cfgForm.apiKey}
              onChange={(e) => setCfgForm({ ...cfgForm, apiKey: e.target.value })}
              placeholder="Trio Mobil panelinden alınan anahtar"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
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
        </form>
      </Modal>
    </div>
  );
};
