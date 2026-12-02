import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDeparturePlan,
  haversineDistanceMeters,
  isLocationCacheFresh,
} from './commutePlanner';
import type { CommuteConfig } from '../types';

test('haversineDistanceMeters computes realistic distance between two Sao Paulo points', () => {
  const paulista = { lat: -23.561414, lng: -46.655881 };
  const ibirapuera = { lat: -23.587416, lng: -46.657634 };
  const dist = haversineDistanceMeters(paulista, ibirapuera);
  // Roughly ~2.9 km
  assert.ok(dist > 2500 && dist < 3400);
});

test('computeDeparturePlan calculates recommended departure time and speed from real route metrics', () => {
  const commute: CommuteConfig = {
    home: {
      label: 'Minha Casa',
      lat: -23.561414,
      lng: -46.655881,
      cachedAt: '2026-12-02T10:00:00.000Z',
    },
    supermarket: {
      label: 'Supermercado Central',
      lat: -23.587416,
      lng: -46.657634,
      cachedAt: '2026-12-02T10:00:00.000Z',
    },
    travelMode: 'DRIVING',
    desiredArrivalTime: '18:30',
    safetyBufferMinutes: 10,
    customSpeedKmh: 30,
    useCustomSpeed: false,
  };

  // 4.5 km in 9 minutes (540,000 ms) => 30 km/h
  const plan = computeDeparturePlan(
    commute,
    { distanceMeters: 4500, durationMillis: 540000, isEstimated: false },
    '17:50'
  );

  assert.ok(plan !== null);
  assert.equal(plan.distanceKm, 4.5);
  assert.equal(plan.travelMinutes, 9);
  assert.equal(plan.averageSpeedKmh, 30);
  assert.equal(plan.latestDepartureTime, '18:21');
  assert.equal(plan.recommendedDepartureTime, '18:11');
  assert.equal(plan.status, 'no_prazo');
});

test('computeDeparturePlan detects late state and computes required speed when behind schedule', () => {
  const commute: CommuteConfig = {
    home: {
      label: 'Casa',
      lat: -23.56,
      lng: -46.65,
      cachedAt: '2026-12-02T10:00:00.000Z',
    },
    supermarket: {
      label: 'Mercado',
      lat: -23.59,
      lng: -46.65,
      cachedAt: '2026-12-02T10:00:00.000Z',
    },
    travelMode: 'DRIVING',
    desiredArrivalTime: '18:00',
    safetyBufferMinutes: 10,
    customSpeedKmh: 30,
    useCustomSpeed: true,
  };

  const plan = computeDeparturePlan(
    commute,
    { distanceMeters: 5000, durationMillis: 600000, isEstimated: false },
    '17:54'
  );

  assert.ok(plan !== null);
  assert.equal(plan.status, 'atrasado');
  assert.equal(plan.requiredSpeedKmhIfLeavingNow, 50);
});

test('isLocationCacheFresh enforces 30-day ToS cache limit', () => {
  const now = Date.parse('2026-12-02T10:00:00.000Z');
  assert.equal(
    isLocationCacheFresh(
      { label: 'Casa', lat: 0, lng: 0, cachedAt: '2026-11-20T10:00:00.000Z' },
      now
    ),
    true
  );
  assert.equal(
    isLocationCacheFresh(
      { label: 'Casa', lat: 0, lng: 0, cachedAt: '2026-10-15T10:00:00.000Z' },
      now
    ),
    false
  );
});
