import { Vehicle } from '../types';

export const DEFAULT_COORDS: Record<
  string,
  {
    lat: number;
    lng: number;
    speedKmh: number;
    ignition: 'on' | 'idle' | 'off';
    fuelLevelPct: number;
  }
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
