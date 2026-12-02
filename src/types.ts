export type ActivityLevel = 'sedentario' | 'moderado' | 'intenso';

export type RoutineCategory =
  | 'trabalho'
  | 'saude'
  | 'agua'
  | 'pausa'
  | 'banco_horas'
  | 'sono';

export interface ScheduleConfig {
  userName: string;
  wakeTime: string; // HH:MM
  workStart: string; // HH:MM
  dailyTargetMinutes: number; // e.g., 480 (8h)
  lunchStart: string; // HH:MM
  lunchDurationMinutes: number; // e.g., 60
  plannedDailyBankMinutes: number; // e.g., 45
  dayOffGoalMinutes: number; // e.g., 480 (1 dia)
  sleepTime: string; // HH:MM
  weightKg: number;
  activityLevel: ActivityLevel;
  workDays: number[]; // 0=Dom ... 6=Sab
  monthlySalary: number;
  monthlyNonEssentialBudget: number;
}

export interface RoutineBlock {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  description: string;
  category: RoutineCategory;
  waterMl?: number;
  tip?: string;
}

export interface HydrationDose {
  id: string;
  time: string;
  ml: number;
  context: string;
}

export interface RoutineSummary {
  normalExitTime: string;
  bankExitTime: string;
  totalDailyWaterMl: number;
  caffeineCutoffTime: string;
  screensOffTime: string;
  blocks: RoutineBlock[];
  hydrationDoses: HydrationDose[];
  cltWarning: string | null;
}

export type TimeEntryType = 'trabalho' | 'folga_compensada';

export interface TimeEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: TimeEntryType;
  entryTime: string;
  lunchOut: string;
  lunchIn: string;
  exitTime: string;
  workedMinutes: number;
  deltaMinutes: number;
  note: string;
}

export interface TimeBankSummary {
  totalBalanceMinutes: number;
  goalMinutes: number;
  progressPercent: number;
  remainingForGoalMinutes: number;
  earnedDaysOff: number;
  averageDailyExtraMinutes: number;
  estimatedWorkDaysToGoal: number | null;
  projectedGoalDate: string | null;
}

export type PurchaseCategory = 'trabalho' | 'saude' | 'casa' | 'lazer';
export type UsageFrequency = 'diario' | 'semanal' | 'mensal' | 'esporadico';
export type AlternativeStatus = 'nao' | 'parcial' | 'sim';
export type PaymentImpact = 'avista_folga' | 'parcelado_ok' | 'aperta_orcamento';
export type PurchaseVerdict = 'comprar' | 'esperar' | 'nao_comprar';
export type PurchaseItemStatus = 'ativo' | 'quarentena' | 'comprado' | 'desistido';

export interface PurchaseInput {
  itemName: string;
  price: number;
  category: PurchaseCategory;
  urgency: 1 | 2 | 3 | 4 | 5;
  frequency: UsageFrequency;
  alreadyHasAlternative: AlternativeStatus;
  paymentImpact: PaymentImpact;
}

export interface PurchaseEvaluation extends PurchaseInput {
  id: string;
  score: number;
  verdict: PurchaseVerdict;
  workHoursCost: number;
  budgetPercent: number;
  reasons: string[];
  recommendation: string;
  status: PurchaseItemStatus;
  cooldownUntil?: string;
  createdAt: string;
}

export interface DailyProgress {
  date: string; // YYYY-MM-DD
  completedBlockIds: string[];
  completedDoseIds: string[];
  extraWaterMl: number;
}

export type TravelModeId = 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TWO_WHEELER' | 'TRANSIT';

export interface SavedLocation {
  label: string;
  lat: number;
  lng: number;
  placeId?: string;
  cachedAt: string; // ISO date for 30-day ToS cache compliance
}

export interface CommuteConfig {
  home: SavedLocation | null;
  supermarket: SavedLocation | null;
  travelMode: TravelModeId;
  desiredArrivalTime: string; // HH:MM
  safetyBufferMinutes: number; // e.g. 10 min for parking/prep
  customSpeedKmh: number; // fallback or user speed override
  useCustomSpeed: boolean;
}

export interface AppState {
  config: ScheduleConfig;
  timeEntries: TimeEntry[];
  purchases: PurchaseEvaluation[];
  dailyProgress: DailyProgress;
  commute: CommuteConfig;
}
