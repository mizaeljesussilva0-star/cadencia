import type { CommuteConfig, SavedLocation, TravelModeId } from '../types';
import { formatMinutesToTime, parseTimeToMinutes } from './routineEngine';

export interface RouteMetrics {
  distanceMeters: number;
  durationMillis: number;
  isEstimated: boolean;
}

export interface DeparturePlan {
  distanceKm: number;
  travelMinutes: number;
  averageSpeedKmh: number;
  recommendedDepartureTime: string;
  latestDepartureTime: string;
  minutesUntilRecommended: number;
  status: 'no_prazo' | 'sair_em_breve' | 'atrasado';
  requiredSpeedKmhIfLeavingNow: number | null;
}

export const DEFAULT_MODE_SPEED_KMH: Record<TravelModeId, number> = {
  WALKING: 5,
  BICYCLING: 15,
  TWO_WHEELER: 35,
  DRIVING: 30,
  TRANSIT: 20,
};

export const TRAVEL_MODE_LABELS: Record<TravelModeId, string> = {
  DRIVING: 'Carro',
  TWO_WHEELER: 'Moto',
  BICYCLING: 'Bicicleta',
  WALKING: 'A pé',
  TRANSIT: 'Transporte público',
};

export function haversineDistanceMeters(
  a: Pick<SavedLocation, 'lat' | 'lng'>,
  b: Pick<SavedLocation, 'lat' | 'lng'>
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

export function isLocationCacheFresh(
  location: SavedLocation | null,
  nowMs: number = Date.now()
): boolean {
  if (!location || !location.cachedAt) return false;
  const cachedMs = Date.parse(location.cachedAt);
  if (Number.isNaN(cachedMs)) return false;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return nowMs - cachedMs <= thirtyDaysMs;
}

export function computeDeparturePlan(
  commute: CommuteConfig,
  routeMetrics: RouteMetrics | null,
  currentTimeStr: string
): DeparturePlan | null {
  if (!commute.home || !commute.supermarket) return null;

  const fallbackDistanceMeters = Math.round(
    haversineDistanceMeters(commute.home, commute.supermarket) * 1.25
  );

  const distanceMeters =
    routeMetrics && routeMetrics.distanceMeters > 0
      ? routeMetrics.distanceMeters
      : fallbackDistanceMeters;

  const distanceKm = Math.max(0.05, Number((distanceMeters / 1000).toFixed(2)));

  let travelMinutes: number;
  let averageSpeedKmh: number;

  if (commute.useCustomSpeed || !routeMetrics || routeMetrics.durationMillis <= 0) {
    averageSpeedKmh = Math.max(
      2,
      Math.min(120, commute.customSpeedKmh || DEFAULT_MODE_SPEED_KMH[commute.travelMode])
    );
    travelMinutes = Math.max(1, Math.ceil((distanceKm / averageSpeedKmh) * 60));
  } else {
    travelMinutes = Math.max(1, Math.ceil(routeMetrics.durationMillis / 60000));
    const durationHours = routeMetrics.durationMillis / 3600000;
    averageSpeedKmh =
      durationHours > 0
        ? Math.max(1, Number((distanceKm / durationHours).toFixed(1)))
        : DEFAULT_MODE_SPEED_KMH[commute.travelMode];
  }

  const arrivalMin = parseTimeToMinutes(commute.desiredArrivalTime);
  const buffer = Math.max(0, Math.min(60, commute.safetyBufferMinutes));

  const latestDepartureMin = arrivalMin - travelMinutes;
  const recommendedDepartureMin = latestDepartureMin - buffer;

  const nowMin = parseTimeToMinutes(currentTimeStr);

  // Compute signed minutes until recommended departure within same-day window
  let diffRecommended = recommendedDepartureMin - nowMin;
  if (diffRecommended < -720) diffRecommended += 1440;
  if (diffRecommended > 720) diffRecommended -= 1440;

  let status: DeparturePlan['status'] = 'no_prazo';
  if (diffRecommended < 0) {
    status = 'atrasado';
  } else if (diffRecommended <= 15) {
    status = 'sair_em_breve';
  }

  let diffToArrival = arrivalMin - nowMin;
  if (diffToArrival < -720) diffToArrival += 1440;
  if (diffToArrival > 720) diffToArrival -= 1440;

  const requiredSpeedKmhIfLeavingNow =
    diffToArrival > 0 && diffRecommended < 0
      ? Number(((distanceKm / diffToArrival) * 60).toFixed(1))
      : null;

  return {
    distanceKm,
    travelMinutes,
    averageSpeedKmh,
    recommendedDepartureTime: formatMinutesToTime(recommendedDepartureMin),
    latestDepartureTime: formatMinutesToTime(latestDepartureMin),
    minutesUntilRecommended: diffRecommended,
    status,
    requiredSpeedKmhIfLeavingNow,
  };
}
