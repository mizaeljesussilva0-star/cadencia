import test from 'node:test';
import assert from 'node:assert/strict';
import { addWorkDays, computeWorkedAndDelta, summarizeTimeBank } from './timeBank';
import { DEFAULT_CONFIG } from './storage';
import type { TimeEntry } from '../types';

test('computeWorkedAndDelta calculates worked minutes and overtime/day-off delta', () => {
  const overtime = computeWorkedAndDelta(
    'trabalho',
    '08:00',
    '12:00',
    '13:00',
    '18:00',
    480
  );
  assert.equal(overtime.workedMinutes, 540);
  assert.equal(overtime.deltaMinutes, 60);

  const dayOff = computeWorkedAndDelta(
    'folga_compensada',
    '08:00',
    '12:00',
    '13:00',
    '17:00',
    480
  );
  assert.equal(dayOff.workedMinutes, 0);
  assert.equal(dayOff.deltaMinutes, -480);
});

test('addWorkDays skips weekends properly', () => {
  // 2026-12-04 is Friday; +1 work day -> Monday 2026-12-07
  assert.equal(addWorkDays('2026-12-04', 1, [1, 2, 3, 4, 5]), '2026-12-07');
});

test('summarizeTimeBank computes goal progress and projected date', () => {
  const entries: TimeEntry[] = [
    {
      id: '1',
      date: '2026-12-01',
      type: 'trabalho',
      entryTime: '08:00',
      lunchOut: '12:00',
      lunchIn: '13:00',
      exitTime: '18:00',
      workedMinutes: 540,
      deltaMinutes: 60,
      note: '',
    },
    {
      id: '2',
      date: '2026-12-02',
      type: 'trabalho',
      entryTime: '08:00',
      lunchOut: '12:00',
      lunchIn: '13:00',
      exitTime: '18:00',
      workedMinutes: 540,
      deltaMinutes: 60,
      note: '',
    },
  ];

  const summary = summarizeTimeBank(
    entries,
    { ...DEFAULT_CONFIG, plannedDailyBankMinutes: 60, dayOffGoalMinutes: 480 },
    '2026-12-02'
  );

  assert.equal(summary.totalBalanceMinutes, 120);
  assert.equal(summary.progressPercent, 25);
  assert.equal(summary.remainingForGoalMinutes, 360);
  assert.equal(summary.estimatedWorkDaysToGoal, 6);
  assert.equal(summary.projectedGoalDate, '2026-12-10');
});
