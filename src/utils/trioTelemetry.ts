import { Vehicle } from '../types';

export function enrichVehicleTelemetry(v: Vehicle): Vehicle {
  const nowLabel = new Date().toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return {
    ...v,
    lat: v.lat ?? 40.756,
    lng: v.lng ?? 30.401,
    speedKmh: v.speedKmh ?? (v.status === 'on_road' ? 82 : 0),
    ignition: v.ignition ?? (v.status === 'on_road' ? 'on' : 'off'),
    fuelLevelPct: v.fuelLevelPct ?? 75,
    lastSignalAt: v.lastSignalAt ?? nowLabel,
  };
}
