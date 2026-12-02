import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Droplets,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  DailyProgress,
  RoutineCategory,
  RoutineSummary,
  ScheduleConfig,
} from '../types';
import { formatDuration } from '../utils/routineEngine';

interface RoutineViewProps {
  config: ScheduleConfig;
  routine: RoutineSummary;
  progress: DailyProgress;
  onToggleBlock: (blockId: string) => void;
  onResetDayProgress: () => void;
  onOpenConfig: () => void;
}

const CATEGORY_LABELS: Record<RoutineCategory, string> = {
  trabalho: 'Trabalho',
  saude: 'Saúde',
  agua: 'Água',
  pausa: 'Pausa Ativa',
  banco_horas: 'Banco de Horas',
  sono: 'Sono',
};

export const RoutineView: React.FC<RoutineViewProps> = ({
  config,
  routine,
  progress,
  onToggleBlock,
  onResetDayProgress,
  onOpenConfig,
}) => {
  const [filter, setFilter] = useState<'todos' | RoutineCategory>('todos');

  const visibleBlocks =
    filter === 'todos'
      ? routine.blocks
      : routine.blocks.filter((b) => b.category === filter);

  const completedCount = progress.completedBlockIds.length;
  const totalCount = routine.blocks.length;

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Rotina Diária Gerada pelos Seus Horários
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Entrada {config.workStart} · Almoço {config.lunchStart} ({config.lunchDurationMinutes}m) ·
            Saída normal {routine.normalExitTime} · Meta banco{' '}
            {formatDuration(config.plannedDailyBankMinutes, true)} ({routine.bankExitTime})
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetDayProgress}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar marcações</span>
          </button>
          <button
            type="button"
            onClick={onOpenConfig}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Alterar Horários</span>
          </button>
        </div>
      </section>

      {routine.cltWarning && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p>{routine.cltWarning}</p>
        </div>
      )}

      {/* Filter & Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto"
          role="tablist"
          aria-label="Filtrar blocos da rotina"
        >
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'trabalho', label: 'Trabalho' },
              { id: 'pausa', label: 'Pausas' },
              { id: 'saude', label: 'Saúde' },
              { id: 'banco_horas', label: 'Banco de Horas' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
          Progresso de hoje: <strong className="text-slate-900 dark:text-slate-100">{completedCount}/{totalCount}</strong> blocos
        </div>
      </div>

      {/* Timeline list */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {visibleBlocks.map((block) => {
          const done = progress.completedBlockIds.includes(block.id);
          return (
            <div key={block.id} className="p-4 sm:p-5 flex items-start gap-4">
              <button
                type="button"
                onClick={() => onToggleBlock(block.id)}
                aria-label={`Marcar bloco ${block.title} como ${done ? 'pendente' : 'concluído'}`}
                aria-pressed={done}
                className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-teal-700 dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                {done ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                )}
              </button>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                      {block.startTime} – {block.endTime}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {CATEGORY_LABELS[block.category]}
                    </span>
                  </div>

                  {block.waterMl && (
                    <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-medium text-sky-700 dark:text-sky-400">
                      <Droplets className="w-3.5 h-3.5" />
                      <span>{block.waterMl} ml</span>
                    </span>
                  )}
                </div>

                <h3
                  className={`text-base font-semibold ${
                    done
                      ? 'line-through text-slate-400 dark:text-slate-500'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {block.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {block.description}
                </p>
                {block.tip && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                    Dica prática: {block.tip}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
