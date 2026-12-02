import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyWaterMl,
  formatDuration,
  formatMinutesToTime,
  generateDailyRoutine,
  parseTimeToMinutes,
} from './routineEngine';
import { DEFAULT_CONFIG } from './storage';

test('time parsing and formatting round-trip accurately', () => {
  assert.equal(parseTimeToMinutes('08:30'), 510);
  assert.equal(formatMinutesToTime(510), '08:30');
  assert.equal(formatMinutesToTime(1440 + 65), '01:05');
  assert.equal(formatDuration(105, true), '+01h 45m');
  assert.equal(formatDuration(-45, true), '-00h 45m');
});

test('daily water calculation scales by weight and activity level', () => {
  assert.equal(calculateDailyWaterMl(80, 'sedentario'), 2800);
  assert.equal(calculateDailyWaterMl(80, 'moderado'), 3100);
  assert.equal(calculateDailyWaterMl(80, 'intenso'), 3400);
});

test('generateDailyRoutine computes normal exit, bank exit, water total sum, and CLT warning', () => {
  const routine = generateDailyRoutine({
    ...DEFAULT_CONFIG,
    workStart: '07:30',
    dailyTargetMinutes: 480,
    lunchDurationMinutes: 60,
    plannedDailyBankMinutes: 60,
    weightKg: 80,
    activityLevel: 'sedentario',
  });

  assert.equal(routine.normalExitTime, '16:30');
  assert.equal(routine.bankExitTime, '17:30');
  assert.equal(routine.totalDailyWaterMl, 2800);
  assert.equal(routine.cltWarning, null);

  const doseSum = routine.hydrationDoses.reduce((s, d) => s + d.ml, 0);
  assert.equal(doseSum, routine.totalDailyWaterMl);
  assert.ok(routine.blocks.some((b) => b.category === 'banco_horas'));

  const overLimit = generateDailyRoutine({
    ...DEFAULT_CONFIG,
    plannedDailyBankMinutes: 150,
  });
  assert.ok(overLimit.cltWarning !== null);
});
