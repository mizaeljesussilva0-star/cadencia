import type {
  PurchaseEvaluation,
  PurchaseInput,
  PurchaseVerdict,
  ScheduleConfig,
} from '../types';

export function calculateHourlyRate(config: ScheduleConfig): number {
  const monthlyHours = Math.max(
    40,
    (config.dailyTargetMinutes / 60) * Math.max(1, config.workDays.length) * 4.33
  );
  const salary = Math.max(1000, config.monthlySalary || 3000);
  return salary / monthlyHours;
}

export function evaluatePurchase(
  input: PurchaseInput,
  config: ScheduleConfig,
  nowIso: string = new Date().toISOString()
): PurchaseEvaluation {
  const safePrice = Math.max(1, input.price);
  const hourlyRate = calculateHourlyRate(config);
  const workHoursCost = Number((safePrice / hourlyRate).toFixed(1));
  const budget = Math.max(50, config.monthlyNonEssentialBudget || 500);
  const budgetPercent = Math.round((safePrice / budget) * 100);

  let score = 50;
  const reasons: string[] = [];

  // 1. Urgência / Necessidade real (1..5)
  const urgencyPoints = (input.urgency - 3) * 12; // -24 to +24
  score += urgencyPoints;
  if (input.urgency >= 4) {
    reasons.push('Necessidade alta ou impacto direto na rotina.');
  } else if (input.urgency <= 2) {
    reasons.push('Baixa urgência: pode ser adiado sem prejuízo.');
  }

  // 2. Frequência de uso
  const freqPointsMap = {
    diario: 20,
    semanal: 10,
    mensal: -6,
    esporadico: -18,
  } as const;
  score += freqPointsMap[input.frequency];
  if (input.frequency === 'diario') {
    reasons.push('Uso diário dilui rapidamente o custo por utilização.');
  } else if (input.frequency === 'esporadico') {
    reasons.push('Uso esporádico gera baixo retorno pelo valor pago.');
  }

  // 3. Redundância (já tem algo que resolve?)
  if (input.alreadyHasAlternative === 'nao') {
    score += 10;
    reasons.push('Não há item substituto em casa ou no trabalho.');
  } else if (input.alreadyHasAlternative === 'parcial') {
    score -= 4;
    reasons.push('Você já possui uma alternativa parcial; avalie se a troca é essencial.');
  } else {
    score -= 22;
    reasons.push('Redundância: você já tem algo funcional para o mesmo objetivo.');
  }

  // 4. Saúde / Trabalho bônus leve para ferramentas reais
  if (input.category === 'saude' && input.urgency >= 3) {
    score += 6;
  } else if (input.category === 'trabalho' && input.frequency === 'diario') {
    score += 6;
  }

  // 5. Impacto financeiro e orçamento mensal
  if (input.paymentImpact === 'avista_folga') {
    score += 10;
  } else if (input.paymentImpact === 'parcelado_ok') {
    score -= 4;
  } else {
    score -= 28;
    reasons.push('Compromete o orçamento do mês ou exige aperto financeiro.');
  }

  if (budgetPercent > 100) {
    score -= 18;
    reasons.push(
      `Consome ${budgetPercent}% do seu teto mensal de compras (${workHoursCost.toFixed(1)}h de trabalho).`
    );
  } else if (budgetPercent > 60) {
    score -= 8;
    reasons.push(
      `Representa ${budgetPercent}% do seu orçamento livre mensal (${workHoursCost.toFixed(1)}h trabalhadas).`
    );
  } else {
    score += 6;
    reasons.push(
      `Cabe com folga no orçamento (${budgetPercent}% do limite mensal · ${workHoursCost.toFixed(1)}h de trabalho).`
    );
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: PurchaseVerdict;
  let recommendation: string;

  if (input.paymentImpact === 'aperta_orcamento' || clampedScore < 45) {
    verdict = 'nao_comprar';
    recommendation =
      'Não compre agora. O custo em horas trabalhadas e o impacto no orçamento superam o benefício imediato.';
  } else if (clampedScore >= 72 && input.alreadyHasAlternative !== 'sim') {
    verdict = 'comprar';
    recommendation =
      'Compra racionalmente aprovada: alta utilidade prática e encaixe saudável no seu orçamento.';
  } else {
    verdict = 'esperar';
    recommendation =
      'Ative a regra das 72 horas: coloque na quarentena e reavalie em 3 dias para filtrar compra por impulso.';
  }

  const cooldownDate = new Date(new Date(nowIso).getTime() + 72 * 3600 * 1000);

  return {
    ...input,
    id: `buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    price: safePrice,
    score: clampedScore,
    verdict,
    workHoursCost,
    budgetPercent,
    reasons,
    recommendation,
    status: verdict === 'esperar' ? 'quarentena' : 'ativo',
    cooldownUntil: verdict === 'esperar' ? cooldownDate.toISOString() : undefined,
    createdAt: nowIso,
  };
}
