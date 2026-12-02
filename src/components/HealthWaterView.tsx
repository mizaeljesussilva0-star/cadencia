import React from 'react';
import {
  CheckCircle2,
  Circle,
  Droplets,
  Eye,
  HeartPulse,
  Moon,
  Coffee,
  RotateCcw,
} from 'lucide-react';
import type { DailyProgress, RoutineSummary, ScheduleConfig } from '../types';

interface HealthWaterViewProps {
  config: ScheduleConfig;
  routine: RoutineSummary;
  progress: DailyProgress;
  onToggleDose: (doseId: string) => void;
  onAddExtraWater: (ml: number) => void;
  onResetExtraWater: () => void;
  onOpenConfig: () => void;
}

export const HealthWaterView: React.FC<HealthWaterViewProps> = ({
  config,
  routine,
  progress,
  onToggleDose,
  onAddExtraWater,
  onResetExtraWater,
  onOpenConfig,
}) => {
  const dosesMl = routine.hydrationDoses
    .filter((d) => progress.completedDoseIds.includes(d.id))
    .reduce((s, d) => s + d.ml, 0);

  const totalMl = dosesMl + progress.extraWaterMl;
  const targetMl = routine.totalDailyWaterMl;
  const pct = Math.min(100, Math.round((totalMl / Math.max(1, targetMl)) * 100));
  const remainingMl = Math.max(0, targetMl - totalMl);

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Hydration Ring & Quick Add */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Plano de Hidratação
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Base científica: 35 ml × {config.weightKg} kg ({config.activityLevel})
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenConfig}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline min-h-[36px]"
            >
              Ajustar peso
            </button>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="text-sky-600 dark:text-sky-500 transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                  {pct}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">concluído</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                {totalMl} ml
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Meta diária: {targetMl} ml
              </p>
              <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                {remainingMl === 0
                  ? 'Meta diária de hidratação atingida'
                  : `Faltam ${remainingMl} ml hoje`}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Registro avulso rápido
            </span>
            <div className="flex flex-wrap gap-2">
              {[200, 300, 500].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => onAddExtraWater(ml)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 text-xs font-mono tabular-nums font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
                >
                  +{ml} ml
                </button>
              ))}
              {progress.extraWaterMl > 0 && (
                <button
                  type="button"
                  onClick={onResetExtraWater}
                  aria-label="Zerar água avulsa registrada"
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Zerar avulso ({progress.extraWaterMl} ml)</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Exact Hydration Schedule */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Que Horas Tomar Água Hoje
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribuído do despertar ({config.wakeTime}) até 75 min antes de dormir ({config.sleepTime})
              </p>
            </div>
            <Droplets className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {routine.hydrationDoses.map((dose) => {
              const done = progress.completedDoseIds.includes(dose.id);
              return (
                <li key={dose.id}>
                  <button
                    type="button"
                    onClick={() => onToggleDose(dose.id)}
                    aria-pressed={done}
                    className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors min-h-[56px]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="shrink-0">
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {dose.time}
                          </span>
                          <span
                            className={`text-sm truncate ${
                              done
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {dose.context}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400 shrink-0">
                      {dose.ml} ml
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Health & Ergonomics Protocol */}
      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Protocolo de Saúde no Trabalho (Adaptado ao seu Turno)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Coffee className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Janela de Cafeína: até {routine.caffeineCutoffTime}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              A cafeína tem meia-vida de 5 a 7 horas. Parar às{' '}
              <strong className="font-mono tabular-nums">{routine.caffeineCutoffTime}</strong> protege
              seu sono profundo para acordar às {config.wakeTime} com energia real.
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Eye className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Ergonomia & Regra 20-20-20</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Mantenha o topo do monitor na altura dos olhos e pés apoiados no chão. A cada 20 min,
              olhe para 6 metros de distância por 20s e levante-se a cada hora por 3 minutos.
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Moon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Desaceleração às {routine.screensOffTime}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Luz azul tardia reduz melatonina. Caminhe 10 min após o almoço ({config.lunchStart}) e
              desconecte de telas pesadas 45 min antes de dormir ({config.sleepTime}).
            </p>
          </div>
        </div>
        <div className="rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <HeartPulse className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <span>
            Banco de horas saudável: prefira acumular de 30 a 60 min por dia com pausas regulares em
            vez de virar noites, preservando sua imunidade e rendimento.
          </span>
        </div>
      </section>
    </div>
  );
};
