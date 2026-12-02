import React, { useEffect, useState } from 'react';
import { X, Clock, Droplets, Wallet, Download, Upload } from 'lucide-react';
import type { ActivityLevel, ScheduleConfig } from '../types';
import { generateDailyRoutine } from '../utils/routineEngine';
import { formatCurrencyBrl } from '../utils/formatters';

interface ScheduleConfigModalProps {
  isOpen: boolean;
  config: ScheduleConfig;
  onClose: () => void;
  onSave: (nextConfig: ScheduleConfig) => void;
  onExportBackup: () => void;
  onTriggerImport: () => void;
}

const WEEKDAY_LABELS = [
  { day: 1, label: 'Seg' },
  { day: 2, label: 'Ter' },
  { day: 3, label: 'Qua' },
  { day: 4, label: 'Qui' },
  { day: 5, label: 'Sex' },
  { day: 6, label: 'Sáb' },
  { day: 0, label: 'Dom' },
];

export const ScheduleConfigModal: React.FC<ScheduleConfigModalProps> = ({
  isOpen,
  config,
  onClose,
  onSave,
  onExportBackup,
  onTriggerImport,
}) => {
  const [draft, setDraft] = useState<ScheduleConfig>(config);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(config);
      setError(null);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const preview = generateDailyRoutine(draft);

  const toggleWorkday = (day: number) => {
    const exists = draft.workDays.includes(day);
    const nextDays = exists
      ? draft.workDays.filter((d) => d !== day)
      : [...draft.workDays, day];
    setDraft({ ...draft, workDays: nextDays });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.workStart || !draft.lunchStart || !draft.wakeTime || !draft.sleepTime) {
      setError('Preencha todos os horários principais da jornada.');
      return;
    }
    if (draft.weightKg < 35 || draft.weightKg > 220) {
      setError('Informe um peso válido entre 35 kg e 220 kg.');
      return;
    }
    if (draft.workDays.length === 0) {
      setError('Selecione pelo menos 1 dia útil na semana.');
      return;
    }
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-config-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="modal-config-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Configurar Horários, Saúde e Orçamento
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              O sistema recalcula sua rotina, água, banco de horas e custo-hora automaticamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configuração de horários"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Preview strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <div className="text-xs">
                <div className="text-slate-500 dark:text-slate-400">Saída padrão / c/ banco</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {preview.normalExitTime} · {preview.bankExitTime}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Droplets className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
              <div className="text-xs">
                <div className="text-slate-500 dark:text-slate-400">Meta de água</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {preview.totalDailyWaterMl} ml/dia ({preview.hydrationDoses.length} doses)
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Wallet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <div className="text-xs">
                <div className="text-slate-500 dark:text-slate-400">Teto de compras</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrencyBrl(draft.monthlyNonEssentialBudget)}/mês
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {/* Section 1: Jornada */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. Horários do Serviço & Banco de Horas
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Acordar</span>
                <input
                  type="time"
                  value={draft.wakeTime}
                  onChange={(e) => setDraft({ ...draft, wakeTime: e.target.value })}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Entrada</span>
                <input
                  type="time"
                  value={draft.workStart}
                  onChange={(e) => setDraft({ ...draft, workStart: e.target.value })}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Almoço</span>
                <input
                  type="time"
                  value={draft.lunchStart}
                  onChange={(e) => setDraft({ ...draft, lunchStart: e.target.value })}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Dormir</span>
                <input
                  type="time"
                  value={draft.sleepTime}
                  onChange={(e) => setDraft({ ...draft, sleepTime: e.target.value })}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Carga diária padrão
                </span>
                <select
                  value={draft.dailyTargetMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyTargetMinutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value={360}>6h 00m (Estágio / Meio turno)</option>
                  <option value={440}>7h 20m (6x1 padrão)</option>
                  <option value={480}>8h 00m (CLT 40h/44h)</option>
                  <option value={528}>8h 48m (Compensado Sábado)</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Duração almoço (min)
                </span>
                <input
                  type="number"
                  min={30}
                  max={120}
                  step={15}
                  value={draft.lunchDurationMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, lunchDurationMinutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Extra/dia p/ banco (min)
                </span>
                <input
                  type="number"
                  min={0}
                  max={180}
                  step={15}
                  value={draft.plannedDailyBankMinutes}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      plannedDailyBankMinutes: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Meta de banco para folga
                </span>
                <select
                  value={draft.dayOffGoalMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, dayOffGoalMinutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value={240}>4h 00m (Meio período de folga)</option>
                  <option value={480}>8h 00m (1 dia completo de folga)</option>
                  <option value={960}>16h 00m (2 dias de folga / feriado)</option>
                  <option value={1440}>24h 00m (3 dias emendados)</option>
                </select>
              </label>

              <div className="text-xs">
                <span className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Dias de trabalho
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAY_LABELS.map((item) => {
                    const active = draft.workDays.includes(item.day);
                    return (
                      <button
                        key={item.day}
                        type="button"
                        onClick={() => toggleWorkday(item.day)}
                        aria-pressed={active}
                        className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700 dark:bg-teal-600 dark:border-teal-600'
                            : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </fieldset>

          {/* Section 2: Saúde & Orçamento */}
          <fieldset className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <legend className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Biometria (Água) & Orçamento de Compras
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Seu peso corporal (kg)
                </span>
                <input
                  type="number"
                  min={35}
                  max={220}
                  value={draft.weightKg}
                  onChange={(e) =>
                    setDraft({ ...draft, weightKg: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Esforço / Clima no trabalho
                </span>
                <select
                  value={draft.activityLevel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      activityLevel: e.target.value as ActivityLevel,
                    })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="sedentario">Escritório / Ar-condicionado</option>
                  <option value="moderado">Misto / Caminhadas ou calor moderado</option>
                  <option value="intenso">Ativo / Físico ou calor intenso</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Renda mensal líquida (R$)
                </span>
                <input
                  type="number"
                  min={500}
                  step={100}
                  value={draft.monthlySalary}
                  onChange={(e) =>
                    setDraft({ ...draft, monthlySalary: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Limite mensal p/ compras livres (R$)
                </span>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={draft.monthlyNonEssentialBudget}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      monthlyNonEssentialBudget: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          </fieldset>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                onClick={onTriggerImport}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restaurar JSON</span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-lg text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
              >
                Salvar e Recalcular Rotina
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
