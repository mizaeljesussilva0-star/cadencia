import React from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Droplets,
  CalendarCheck,
  ShoppingBag,
  ArrowRight,
  Plus,
} from 'lucide-react';
import type {
  DailyProgress,
  PurchaseEvaluation,
  RoutineSummary,
  ScheduleConfig,
  TimeBankSummary,
} from '../types';
import { formatDuration, parseTimeToMinutes } from '../utils/routineEngine';
import { formatCurrencyBrl, formatDatePtBr } from '../utils/formatters';

interface OverviewViewProps {
  config: ScheduleConfig;
  routine: RoutineSummary;
  timeBank: TimeBankSummary;
  purchases: PurchaseEvaluation[];
  progress: DailyProgress;
  currentTimeStr: string;
  onToggleBlock: (blockId: string) => void;
  onToggleDose: (doseId: string) => void;
  onQuickClockToday: () => void;
  onNavigate: (tab: 'rotina' | 'banco' | 'saude' | 'compras') => void;
  onOpenConfig: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  config,
  routine,
  timeBank,
  purchases,
  progress,
  currentTimeStr,
  onToggleBlock,
  onToggleDose,
  onQuickClockToday,
  onNavigate,
  onOpenConfig,
}) => {
  const completedDosesMl = routine.hydrationDoses
    .filter((d) => progress.completedDoseIds.includes(d.id))
    .reduce((sum, d) => sum + d.ml, 0);
  const totalWaterDrunk = completedDosesMl + progress.extraWaterMl;
  const waterPercent = Math.min(
    100,
    Math.round((totalWaterDrunk / Math.max(1, routine.totalDailyWaterMl)) * 100)
  );

  const nowMin = parseTimeToMinutes(currentTimeStr);

  const nextDose =
    routine.hydrationDoses.find(
      (d) =>
        !progress.completedDoseIds.includes(d.id) &&
        parseTimeToMinutes(d.time) >= nowMin - 20
    ) ||
    routine.hydrationDoses.find((d) => !progress.completedDoseIds.includes(d.id)) ||
    routine.hydrationDoses[routine.hydrationDoses.length - 1];

  const nextBlock =
    routine.blocks.find(
      (b) =>
        !progress.completedBlockIds.includes(b.id) &&
        parseTimeToMinutes(b.endTime) >= nowMin
    ) ||
    routine.blocks.find((b) => !progress.completedBlockIds.includes(b.id)) ||
    null;

  const isBlockCurrent =
    nextBlock !== null &&
    parseTimeToMinutes(nextBlock.startTime) <= nowMin &&
    parseTimeToMinutes(nextBlock.endTime) >= nowMin;

  const savedAmount = purchases
    .filter((p) => p.status === 'desistido')
    .reduce((s, p) => s + p.price, 0);
  const quarantineCount = purchases.filter((p) => p.status === 'quarentena').length;

  return (
    <div className="space-y-6">
      {/* Focal Anchor Banner */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums font-medium text-teal-700 dark:text-teal-400">
                Agora: {currentTimeStr}
              </span>
              <span aria-hidden="true">·</span>
              <span>Entrada {config.workStart}</span>
              <span aria-hidden="true">·</span>
              <span>Saída padrão {routine.normalExitTime}</span>
              {config.plannedDailyBankMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    Saída c/ banco {routine.bankExitTime}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
              {nextBlock
                ? `${isBlockCurrent ? 'Agora na rotina' : 'Próximo passo'}: ${nextBlock.title}`
                : 'Jornada de hoje concluída'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {nextBlock
                ? `${nextBlock.startTime} às ${nextBlock.endTime} — ${nextBlock.description}`
                : 'Todos os blocos da sua rotina foram finalizados. Mantenha o descanso.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {nextDose && (
              <button
                type="button"
                onClick={() => onToggleDose(nextDose.id)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 text-sm font-medium hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Droplets className="w-4 h-4 shrink-0" />
                <span>
                  Tomar {nextDose.ml} ml ({nextDose.time})
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onQuickClockToday}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Registrar Ponto Hoje</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-column KPI strip */}
      <section
        aria-label="Indicadores principais"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Banco de Horas</span>
            <CalendarCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <div>
            <div
              className={`text-2xl font-mono tabular-nums font-bold ${
                timeBank.totalBalanceMinutes >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {formatDuration(timeBank.totalBalanceMinutes, true)}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {timeBank.remainingForGoalMinutes === 0
                ? 'Meta de folga atingida'
                : `Faltam ${formatDuration(timeBank.remainingForGoalMinutes)} p/ folga`}
              {timeBank.projectedGoalDate && timeBank.remainingForGoalMinutes > 0
                ? ` · ${formatDatePtBr(timeBank.projectedGoalDate)}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('banco')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 self-start min-h-[32px]"
          >
            <span>Gerenciar folgas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Hidratação Diária</span>
            <Droplets className="w-4 h-4 text-sky-700 dark:text-sky-400" />
          </div>
          <div>
            <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {totalWaterDrunk}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                / {routine.totalDailyWaterMl} ml
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-600 dark:bg-sky-500 transition-all duration-300"
                style={{ width: `${waterPercent}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('saude')}
            className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1 self-start min-h-[32px]"
          >
            <span>Horários de água</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Blocos da Rotina</span>
            <Clock className="w-4 h-4 text-slate-600 dark:text-slate-400" />
          </div>
          <div>
            <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {progress.completedBlockIds.length}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                / {routine.blocks.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Corte cafeína {routine.caffeineCutoffTime} · Telas {routine.screensOffTime}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rotina')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 self-start min-h-[32px]"
          >
            <span>Ver linha do tempo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Decisor de Compras</span>
            <ShoppingBag className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          </div>
          <div>
            <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {formatCurrencyBrl(savedAmount)}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Economizados · {quarantineCount} em quarentena
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('compras')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 self-start min-h-[32px]"
          >
            <span>Avaliar uma compra</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Two-column actionable summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Routine Preview */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Roteiro de Hoje no Serviço
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Toque para concluir cada bloco · Ajuste em Horários
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenConfig}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Ajustar horários
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {routine.blocks.slice(0, 6).map((block) => {
              const done = progress.completedBlockIds.includes(block.id);
              return (
                <li key={block.id}>
                  <button
                    type="button"
                    onClick={() => onToggleBlock(block.id)}
                    aria-pressed={done}
                    className="w-full text-left px-5 py-3.5 flex items-start gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors min-h-[56px]"
                  >
                    <span className="mt-0.5 text-teal-700 dark:text-teal-400 shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-medium ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {block.title}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {block.startTime} – {block.endTime}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {block.description}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('rotina')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline min-h-[36px] inline-flex items-center gap-1"
            >
              <span>Ver todos os {routine.blocks.length} blocos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Hydration Quick Schedule */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Horários de Água
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Meta de {routine.totalDailyWaterMl} ml para {config.weightKg} kg
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
              {waterPercent}%
            </span>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {routine.hydrationDoses.map((dose) => {
              const checked = progress.completedDoseIds.includes(dose.id);
              return (
                <li key={dose.id}>
                  <button
                    type="button"
                    onClick={() => onToggleDose(dose.id)}
                    aria-pressed={checked}
                    className="w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors min-h-[48px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0">
                        {checked ? (
                          <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                        )}
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                        {dose.time}
                      </span>
                      <span
                        className={`text-xs truncate ${
                          checked
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {dose.context}
                      </span>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400 shrink-0">
                      {dose.ml} ml
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
};
