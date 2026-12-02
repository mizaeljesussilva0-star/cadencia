import type { AppState, CommuteConfig, ScheduleConfig, TimeEntry } from '../types';
import { evaluatePurchase } from './purchaseAdvisor';
import { computeWorkedAndDelta } from './timeBank';
import { isLocationCacheFresh } from './commutePlanner';

const STORAGE_KEY = 'cadencia_app_state_v1';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRelativeDateIso(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEFAULT_CONFIG: ScheduleConfig = {
  userName: 'Você',
  wakeTime: '06:30',
  workStart: '08:00',
  dailyTargetMinutes: 480, // 8h00
  lunchStart: '12:00',
  lunchDurationMinutes: 60,
  plannedDailyBankMinutes: 45, // +45m/dia
  dayOffGoalMinutes: 480, // 8h = 1 folga
  sleepTime: '22:30',
  weightKg: 74,
  activityLevel: 'moderado',
  workDays: [1, 2, 3, 4, 5],
  monthlySalary: 3800,
  monthlyNonEssentialBudget: 650,
};

export const DEFAULT_COMMUTE: CommuteConfig = {
  home: null,
  supermarket: null,
  travelMode: 'DRIVING',
  desiredArrivalTime: '18:30',
  safetyBufferMinutes: 10,
  customSpeedKmh: 30,
  useCustomSpeed: false,
};

export function createInitialState(): AppState {
  const today = getTodayIso();

  const rawSeeds: Array<{
    offset: number;
    entry: string;
    lOut: string;
    lIn: string;
    exit: string;
    note: string;
  }> = [
    { offset: -5, entry: '08:00', lOut: '12:00', lIn: '13:00', exit: '17:45', note: 'Fechamento de relatório semanal' },
    { offset: -4, entry: '07:55', lOut: '12:00', lIn: '13:00', exit: '17:45', note: 'Adiantamento de demanda' },
    { offset: -3, entry: '08:00', lOut: '12:05', lIn: '13:05', exit: '18:00', note: 'Atendimento pós-expediente' },
    { offset: -2, entry: '08:05', lOut: '12:00', lIn: '13:00', exit: '17:30', note: 'Revisão de metas' },
    { offset: -1, entry: '08:00', lOut: '12:00', lIn: '13:00', exit: '17:50', note: 'Organização de entregas' },
  ];

  const timeEntries: TimeEntry[] = rawSeeds.map((seed, idx) => {
    const calc = computeWorkedAndDelta(
      'trabalho',
      seed.entry,
      seed.lOut,
      seed.lIn,
      seed.exit,
      DEFAULT_CONFIG.dailyTargetMinutes
    );
    return {
      id: `entry-seed-${idx + 1}`,
      date: getRelativeDateIso(seed.offset),
      type: 'trabalho',
      entryTime: seed.entry,
      lunchOut: seed.lOut,
      lunchIn: seed.lIn,
      exitTime: seed.exit,
      workedMinutes: calc.workedMinutes,
      deltaMinutes: calc.deltaMinutes,
      note: seed.note,
    };
  });

  const samplePurchases = [
    evaluatePurchase(
      {
        itemName: 'Garrafa térmica inox 1L',
        price: 115,
        category: 'saude',
        urgency: 4,
        frequency: 'diario',
        alreadyHasAlternative: 'nao',
        paymentImpact: 'avista_folga',
      },
      DEFAULT_CONFIG
    ),
    evaluatePurchase(
      {
        itemName: 'Fone Bluetooth com cancelamento de ruído',
        price: 420,
        category: 'trabalho',
        urgency: 3,
        frequency: 'diario',
        alreadyHasAlternative: 'parcial',
        paymentImpact: 'parcelado_ok',
      },
      DEFAULT_CONFIG
    ),
  ];

  return {
    config: DEFAULT_CONFIG,
    timeEntries,
    purchases: samplePurchases,
    dailyProgress: {
      date: today,
      completedBlockIds: [],
      completedDoseIds: [],
      extraWaterMl: 0,
    },
    commute: DEFAULT_COMMUTE,
  };
}

export function loadAppState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as AppState;
    const today = getTodayIso();

    const dailyProgress =
      parsed.dailyProgress && parsed.dailyProgress.date === today
        ? parsed.dailyProgress
        : {
            date: today,
            completedBlockIds: [],
            completedDoseIds: [],
            extraWaterMl: 0,
          };

    const rawCommute = parsed.commute
      ? { ...DEFAULT_COMMUTE, ...parsed.commute }
      : DEFAULT_COMMUTE;

    const commute: CommuteConfig = {
      ...rawCommute,
      home: isLocationCacheFresh(rawCommute.home) ? rawCommute.home : null,
      supermarket: isLocationCacheFresh(rawCommute.supermarket)
        ? rawCommute.supermarket
        : null,
    };

    return {
      config: { ...DEFAULT_CONFIG, ...(parsed.config || {}) },
      timeEntries: Array.isArray(parsed.timeEntries) ? parsed.timeEntries : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      dailyProgress,
      commute,
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}
