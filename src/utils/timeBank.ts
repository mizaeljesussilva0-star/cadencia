import type {
  ScheduleConfig,
  TimeBankSummary,
  TimeEntry,
  TimeEntryType,
} from '../types';
import { parseTimeToMinutes } from './routineEngine';

export function computeWorkedAndDelta(
  type: TimeEntryType,
  entryTime: string,
  lunchOut: string,
  lunchIn: string,
  exitTime: string,
  dailyTargetMinutes: number
): { workedMinutes: number; deltaMinutes: number } {
  if (type === 'folga_compensada') {
    return {
      workedMinutes: 0,
      deltaMinutes: -dailyTargetMinutes,
    };
  }

  const start = parseTimeToMinutes(entryTime);
  const lOut = parseTimeToMinutes(lunchOut);
  const lIn = parseTimeToMinutes(lunchIn);
  const end = parseTimeToMinutes(exitTime);

  const morning = Math.max(0, lOut - start);
  const afternoon = Math.max(0, end - lIn);
  const workedMinutes = morning + afternoon;
  const deltaMinutes = workedMinutes - dailyTargetMinutes;

  return { workedMinutes, deltaMinutes };
}

export function addWorkDays(
  fromDateIso: string,
  workDaysNeeded: number,
  allowedWeekdays: number[]
): string | null {
  if (workDaysNeeded <= 0) return fromDateIso;
  const activeWeekdays =
    allowedWeekdays.length > 0 ? allowedWeekdays : [1, 2, 3, 4, 5];

  const [y, m, d] = fromDateIso.split('-').map(Number);
  if (!y || !m || !d) return null;

  const cursor = new Date(Date.UTC(y, m - 1, d));
  let counted = 0;
  let safety = 0;

  while (counted < workDaysNeeded && safety < 365) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const weekday = cursor.getUTCDay();
    if (activeWeekdays.includes(weekday)) {
      counted += 1;
    }
    safety += 1;
  }

  return cursor.toISOString().slice(0, 10);
}

export function summarizeTimeBank(
  entries: TimeEntry[],
  config: ScheduleConfig,
  referenceDateIso: string
): TimeBankSummary {
  const totalBalanceMinutes = entries.reduce(
    (sum, item) => sum + item.deltaMinutes,
    0
  );

  const goalMinutes = Math.max(60, config.dayOffGoalMinutes);
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round((totalBalanceMinutes / goalMinutes) * 100))
  );
  const remainingForGoalMinutes = Math.max(0, goalMinutes - totalBalanceMinutes);

  const earnedDaysOff =
    totalBalanceMinutes >= config.dailyTargetMinutes
      ? Math.floor(totalBalanceMinutes / config.dailyTargetMinutes)
      : 0;

  const workEntries = entries.filter((e) => e.type === 'trabalho');
  const averageDailyExtraMinutes =
    workEntries.length > 0
      ? Math.round(
          workEntries.reduce((s, e) => s + e.deltaMinutes, 0) / workEntries.length
        )
      : config.plannedDailyBankMinutes;

  const pace =
    config.plannedDailyBankMinutes > 0
      ? config.plannedDailyBankMinutes
      : averageDailyExtraMinutes;

  let estimatedWorkDaysToGoal: number | null = null;
  let projectedGoalDate: string | null = null;

  if (remainingForGoalMinutes === 0) {
    estimatedWorkDaysToGoal = 0;
    projectedGoalDate = referenceDateIso;
  } else if (pace > 0) {
    estimatedWorkDaysToGoal = Math.ceil(remainingForGoalMinutes / pace);
    projectedGoalDate = addWorkDays(
      referenceDateIso,
      estimatedWorkDaysToGoal,
      config.workDays
    );
  }

  return {
    totalBalanceMinutes,
    goalMinutes,
    progressPercent,
    remainingForGoalMinutes,
    earnedDaysOff,
    averageDailyExtraMinutes,
    estimatedWorkDaysToGoal,
    projectedGoalDate,
  };
}
