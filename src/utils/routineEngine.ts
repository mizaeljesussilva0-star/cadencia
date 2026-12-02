import type {
  ActivityLevel,
  HydrationDose,
  RoutineBlock,
  RoutineSummary,
  ScheduleConfig,
} from '../types';

export function parseTimeToMinutes(timeStr: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return 0;
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(minutes: number, showSign = false): string {
  const sign = minutes < 0 ? '-' : showSign && minutes > 0 ? '+' : '';
  const abs = Math.abs(Math.round(minutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

export function calculateDailyWaterMl(
  weightKg: number,
  activityLevel: ActivityLevel
): number {
  const safeWeight = Math.min(220, Math.max(35, weightKg || 70));
  const baseMl = safeWeight * 35;
  const bonus =
    activityLevel === 'intenso' ? 600 : activityLevel === 'moderado' ? 300 : 0;
  // Round to nearest 50ml for practical measurement
  return Math.round((baseMl + bonus) / 50) * 50;
}

export function generateHydrationSchedule(
  wakeMin: number,
  workStartMin: number,
  lunchStartMin: number,
  lunchEndMin: number,
  bankExitMin: number,
  sleepMin: number,
  totalMl: number
): HydrationDose[] {
  // End hydration 75 minutes before sleep to protect sleep architecture
  let effectiveSleepMin = sleepMin;
  if (effectiveSleepMin <= wakeMin) {
    effectiveSleepMin += 1440;
  }
  const lastWaterMin = Math.max(bankExitMin + 30, effectiveSleepMin - 75);

  const rawSlots: Array<{ min: number; context: string; weight: number }> = [
    { min: wakeMin + 10, context: 'Ao despertar (reidratação)', weight: 1.2 },
    { min: workStartMin + 20, context: 'Início do expediente', weight: 1.0 },
    { min: Math.round((workStartMin + lunchStartMin) / 2), context: 'Meio da manhã', weight: 1.0 },
    { min: Math.max(workStartMin + 40, lunchStartMin - 25), context: 'Pré-almoço (digestão)', weight: 0.9 },
    { min: lunchEndMin + 35, context: 'Retorno do almoço', weight: 1.0 },
    { min: Math.round((lunchEndMin + bankExitMin) / 2), context: 'Meio da tarde (foco)', weight: 1.1 },
    { min: Math.max(lunchEndMin + 60, bankExitMin - 20), context: 'Reta final do serviço', weight: 1.0 },
    { min: lastWaterMin, context: 'Última dose leve antes do sono', weight: 0.8 },
  ];

  // Deduplicate or space slots at least 40 minutes apart
  const spacedSlots: typeof rawSlots = [];
  for (const slot of rawSlots) {
    const prev = spacedSlots[spacedSlots.length - 1];
    if (!prev || slot.min - prev.min >= 40) {
      spacedSlots.push(slot);
    }
  }

  const totalWeight = spacedSlots.reduce((acc, s) => acc + s.weight, 0);
  let allocated = 0;

  return spacedSlots.map((slot, index) => {
    const isLast = index === spacedSlots.length - 1;
    const ml = isLast
      ? Math.max(150, totalMl - allocated)
      : Math.round(((totalMl * slot.weight) / totalWeight) / 25) * 25;
    allocated += ml;

    return {
      id: `dose-${index + 1}`,
      time: formatMinutesToTime(slot.min),
      ml,
      context: slot.context,
    };
  });
}

export function generateDailyRoutine(config: ScheduleConfig): RoutineSummary {
  const wakeMin = parseTimeToMinutes(config.wakeTime);
  const workStartMin = parseTimeToMinutes(config.workStart);
  const lunchStartMin = parseTimeToMinutes(config.lunchStart);
  const lunchDuration = Math.max(30, Math.min(120, config.lunchDurationMinutes));
  const lunchEndMin = lunchStartMin + lunchDuration;
  const sleepMinRaw = parseTimeToMinutes(config.sleepTime);
  const sleepMin = sleepMinRaw <= wakeMin ? sleepMinRaw + 1440 : sleepMinRaw;

  const targetWork = Math.max(240, Math.min(600, config.dailyTargetMinutes));
  const plannedBank = Math.max(0, Math.min(180, config.plannedDailyBankMinutes));

  const normalExitMin = workStartMin + targetWork + lunchDuration;
  const bankExitMin = normalExitMin + plannedBank;

  const totalDailyWaterMl = calculateDailyWaterMl(
    config.weightKg,
    config.activityLevel
  );

  const hydrationDoses = generateHydrationSchedule(
    wakeMin,
    workStartMin,
    lunchStartMin,
    lunchEndMin,
    bankExitMin,
    sleepMinRaw,
    totalDailyWaterMl
  );

  const caffeineCutoffMin = sleepMin - 480; // 8h before sleep
  const screensOffMin = sleepMin - 45;

  const cltWarning =
    plannedBank > 120
      ? 'Atenção: mais de 2h extras por dia ultrapassa o limite padrão da CLT (art. 59) e aumenta fadiga.'
      : null;

  const blocks: RoutineBlock[] = [];

  if (workStartMin - wakeMin >= 30) {
    blocks.push({
      id: 'block-wake',
      startTime: formatMinutesToTime(wakeMin),
      endTime: formatMinutesToTime(Math.min(workStartMin - 15, wakeMin + 45)),
      title: 'Despertar, luz natural e hidratação',
      description: `Beba ${hydrationDoses[0]?.ml ?? 300} ml de água antes do café e exponha-se à luz natural por 10 minutos.`,
      category: 'saude',
      waterMl: hydrationDoses[0]?.ml,
      tip: 'Evite checar mensagens de trabalho nos primeiros 20 minutos.',
    });
  }

  // Morning deep work split around mid-morning ergonomic pause
  const morningDuration = Math.max(60, lunchStartMin - workStartMin);
  const midMorningBreakMin = workStartMin + Math.round(morningDuration * 0.52);

  blocks.push({
    id: 'block-morning-1',
    startTime: formatMinutesToTime(workStartMin),
    endTime: formatMinutesToTime(midMorningBreakMin),
    title: 'Bloco 1: Tarefas de alta complexidade',
    description: 'Aproveite o pico de foco matinal para resolver demandas que exigem raciocínio profundo.',
    category: 'trabalho',
    waterMl: hydrationDoses[1]?.ml,
    tip: 'Regra 20-20-20: a cada 20 min, olhe para algo a 6m de distância por 20s.',
  });

  blocks.push({
    id: 'block-break-1',
    startTime: formatMinutesToTime(midMorningBreakMin),
    endTime: formatMinutesToTime(midMorningBreakMin + 10),
    title: 'Pausa ergonômica e água',
    description: `Levante da cadeira, alongue punhos e coluna cervical e tome ${hydrationDoses[2]?.ml ?? 250} ml de água.`,
    category: 'pausa',
    waterMl: hydrationDoses[2]?.ml,
  });

  blocks.push({
    id: 'block-morning-2',
    startTime: formatMinutesToTime(midMorningBreakMin + 10),
    endTime: formatMinutesToTime(lunchStartMin),
    title: 'Bloco 2: Reuniões, e-mails e alinhamentos',
    description: 'Conclua pendências rápidas antes do intervalo e organize a lista da tarde.',
    category: 'trabalho',
    waterMl: hydrationDoses[3]?.ml,
  });

  blocks.push({
    id: 'block-lunch',
    startTime: formatMinutesToTime(lunchStartMin),
    endTime: formatMinutesToTime(lunchEndMin),
    title: 'Almoço consciente + caminhada leve',
    description: 'Faça a refeição longe das telas e caminhe 10 minutos ao final para estabilizar a energia da tarde.',
    category: 'saude',
    tip: 'Mastigação lenta reduz sonolência pós-almoço.',
  });

  const afternoonEndNormal = normalExitMin;
  const afternoonSpan = Math.max(60, afternoonEndNormal - lunchEndMin);
  const afternoonBreakMin = lunchEndMin + Math.round(afternoonSpan * 0.5);

  blocks.push({
    id: 'block-afternoon-1',
    startTime: formatMinutesToTime(lunchEndMin),
    endTime: formatMinutesToTime(afternoonBreakMin),
    title: 'Bloco 3: Execução operacional da tarde',
    description: `Mantenha o ritmo constante. Corte cafeína após ${formatMinutesToTime(caffeineCutoffMin)} para proteger seu sono.`,
    category: 'trabalho',
    waterMl: hydrationDoses[4]?.ml,
  });

  blocks.push({
    id: 'block-break-2',
    startTime: formatMinutesToTime(afternoonBreakMin),
    endTime: formatMinutesToTime(afternoonBreakMin + 10),
    title: 'Pausa postural e hidratação',
    description: `Alongue ombros e lombar, caminhe pelo ambiente e tome ${hydrationDoses[5]?.ml ?? 250} ml de água.`,
    category: 'pausa',
    waterMl: hydrationDoses[5]?.ml,
  });

  blocks.push({
    id: 'block-afternoon-2',
    startTime: formatMinutesToTime(afternoonBreakMin + 10),
    endTime: formatMinutesToTime(normalExitMin),
    title: 'Bloco 4: Fechamento da jornada padrão',
    description: 'Finalize entregas previstas para a carga contratual e revise o que fica para amanhã.',
    category: 'trabalho',
    waterMl: hydrationDoses[6]?.ml,
  });

  if (plannedBank > 0) {
    blocks.push({
      id: 'block-time-bank',
      startTime: formatMinutesToTime(normalExitMin),
      endTime: formatMinutesToTime(bankExitMin),
      title: `Janela Banco de Horas (+${plannedBank} min)`,
      description: 'Tempo focado para adiantar demandas estratégicas e acumular crédito para sua próxima folga.',
      category: 'banco_horas',
      tip: 'Registre o ponto exato ao encerrar para manter o saldo fiel.',
    });
  }

  blocks.push({
    id: 'block-evening',
    startTime: formatMinutesToTime(screensOffMin),
    endTime: formatMinutesToTime(sleepMin),
    title: 'Desaceleração e higiene do sono',
    description: 'Reduza luzes fortes, deixe o celular carregando fora do alcance da cama e prepare roupas/itens do próximo dia.',
    category: 'sono',
    tip: '7h a 8h de sono preservam memória e controle emocional no trabalho.',
  });

  return {
    normalExitTime: formatMinutesToTime(normalExitMin),
    bankExitTime: formatMinutesToTime(bankExitMin),
    totalDailyWaterMl,
    caffeineCutoffTime: formatMinutesToTime(caffeineCutoffMin),
    screensOffTime: formatMinutesToTime(screensOffMin),
    blocks,
    hydrationDoses,
    cltWarning,
  };
}
