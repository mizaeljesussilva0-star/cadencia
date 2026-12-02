import React, { useEffect, useState } from 'react';
import { CalendarCheck, Plus, Trash2, Coffee } from 'lucide-react';
import type { ScheduleConfig, TimeBankSummary, TimeEntry, TimeEntryType } from '../types';
import { computeWorkedAndDelta } from '../utils/timeBank';
import { formatDuration, formatMinutesToTime, parseTimeToMinutes } from '../utils/routineEngine';
import { formatDatePtBr } from '../utils/formatters';
import { getTodayIso } from '../utils/storage';

interface TimeBankViewProps {
  config: ScheduleConfig;
  entries: TimeEntry[];
  summary: TimeBankSummary;
  onAddEntry: (entry: TimeEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export const TimeBankView: React.FC<TimeBankViewProps> = ({
  config,
  entries,
  summary,
  onAddEntry,
  onDeleteEntry,
}) => {
  const defaultLunchOut = config.lunchStart;
  const defaultLunchIn = formatMinutesToTime(
    parseTimeToMinutes(config.lunchStart) + config.lunchDurationMinutes
  );
  const defaultExitWithGoal = formatMinutesToTime(
    parseTimeToMinutes(config.workStart) +
      config.dailyTargetMinutes +
      config.lunchDurationMinutes +
      config.plannedDailyBankMinutes
  );

  const [date, setDate] = useState<string>(getTodayIso());
  const [type, setType] = useState<TimeEntryType>('trabalho');
  const [entryTime, setEntryTime] = useState<string>(config.workStart);
  const [lunchOut, setLunchOut] = useState<string>(defaultLunchOut);
  const [lunchIn, setLunchIn] = useState<string>(defaultLunchIn);
  const [exitTime, setExitTime] = useState<string>(defaultExitWithGoal);
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setEntryTime(config.workStart);
    setLunchOut(defaultLunchOut);
    setLunchIn(defaultLunchIn);
    setExitTime(defaultExitWithGoal);
  }, [config.workStart, defaultLunchOut, defaultLunchIn, defaultExitWithGoal]);

  const liveCalc = computeWorkedAndDelta(
    type,
    entryTime,
    lunchOut,
    lunchIn,
    exitTime,
    config.dailyTargetMinutes
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) {
      setFormError('Informe a data do registro.');
      return;
    }
    if (type === 'trabalho' && liveCalc.workedMinutes <= 0) {
      setFormError('Os horários informados resultam em 0 minutos trabalhados. Confira saída e almoço.');
      return;
    }

    setFormError(null);
    onAddEntry({
      id: `entry-${Date.now()}`,
      date,
      type,
      entryTime,
      lunchOut,
      lunchIn,
      exitTime,
      workedMinutes: liveCalc.workedMinutes,
      deltaMinutes: liveCalc.deltaMinutes,
      note: note.trim(),
    });
    setNote('');
  };

  const handleQuickFillGoal = () => {
    setType('trabalho');
    setDate(getTodayIso());
    setEntryTime(config.workStart);
    setLunchOut(defaultLunchOut);
    setLunchIn(defaultLunchIn);
    setExitTime(defaultExitWithGoal);
    setNote('Jornada cumprida com meta de banco');
    setFormError(null);
  };

  const handleQuickDayOff = () => {
    setType('folga_compensada');
    setDate(getTodayIso());
    setNote('Folga compensada pelo banco de horas');
    setFormError(null);
  };

  const sortedEntries = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6">
      {/* Summary & Day-off Projection */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saldo acumulado atual · Meta de folga: {formatDuration(summary.goalMinutes)}
            </p>
            <div className="flex items-baseline gap-3 mt-1">
              <h2
                className={`text-3xl sm:text-4xl font-mono tabular-nums font-bold ${
                  summary.totalBalanceMinutes >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatDuration(summary.totalBalanceMinutes, true)}
              </h2>
              <span className="text-sm text-slate-600 dark:text-slate-300">
                ({summary.progressPercent}% da meta)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="block text-slate-500 dark:text-slate-400">Folgas disponíveis</span>
              <span className="text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {summary.earnedDaysOff} {summary.earnedDaysOff === 1 ? 'dia' : 'dias'}
              </span>
            </div>
            <div>
              <span className="block text-slate-500 dark:text-slate-400">Média diária</span>
              <span className="text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatDuration(summary.averageDailyExtraMinutes, true)}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="block text-slate-500 dark:text-slate-400">Previsão da folga</span>
              <span className="text-base font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                {summary.remainingForGoalMinutes === 0
                  ? 'Pronta para usar'
                  : summary.projectedGoalDate
                  ? `${formatDatePtBr(summary.projectedGoalDate)} (${summary.estimatedWorkDaysToGoal}d)`
                  : 'Defina extra > 0'}
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-300"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {summary.remainingForGoalMinutes === 0
              ? 'Você já acumulou horas suficientes para solicitar sua folga sem desconto.'
              : `Fazendo +${config.plannedDailyBankMinutes} min por dia útil, faltam ${formatDuration(
                  summary.remainingForGoalMinutes
                )} (${summary.estimatedWorkDaysToGoal ?? '—'} dias úteis).`}
          </p>
        </div>
      </section>

      {/* Form + History split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Lançar Ponto ou Folga
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleQuickFillGoal}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Preencher Meta
              </button>
              <button
                type="button"
                onClick={handleQuickDayOff}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap"
              >
                Usar Folga
              </button>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Data</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Tipo</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as TimeEntryType)}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="trabalho">Dia Trabalhado</option>
                  <option value="folga_compensada">Folga Compensada</option>
                </select>
              </label>
            </div>

            {type === 'trabalho' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Entrada</span>
                  <input
                    type="time"
                    value={entryTime}
                    onChange={(e) => setEntryTime(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Saída Almoço</span>
                  <input
                    type="time"
                    value={lunchOut}
                    onChange={(e) => setLunchOut(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Volta Almoço</span>
                  <input
                    type="time"
                    value={lunchIn}
                    onChange={(e) => setLunchIn(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Saída Final</span>
                  <input
                    type="time"
                    value={exitTime}
                    onChange={(e) => setExitTime(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
            )}

            <label className="block text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Observação (opcional)
              </span>
              <input
                type="text"
                placeholder="Ex: Fechamento mensal ou folga sexta"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                {type === 'trabalho'
                  ? `Trabalhado: ${formatDuration(liveCalc.workedMinutes)}`
                  : 'Abate da carga diária'}
              </span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  liveCalc.deltaMinutes >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                Saldo: {formatDuration(liveCalc.deltaMinutes, true)}
              </span>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Salvar Registro no Banco</span>
            </button>
          </form>
        </section>

        {/* Entries History */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Histórico de Registros ({sortedEntries.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Meta diária: {formatDuration(config.dailyTargetMinutes)}
            </span>
          </div>

          {sortedEntries.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CalendarCheck className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Nenhum ponto registrado ainda.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lance seu primeiro expediente ao lado para acompanhar o saldo até sua folga.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40">
                    <th className="py-2.5 px-4 font-medium">Data</th>
                    <th className="py-2.5 px-4 font-medium">Horários / Nota</th>
                    <th className="py-2.5 px-4 font-medium text-right">Trabalhado</th>
                    <th className="py-2.5 px-4 font-medium text-right">Saldo</th>
                    <th className="py-2.5 px-3 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {sortedEntries.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatDatePtBr(item.date)}
                      </td>
                      <td className="py-3 px-4">
                        {item.type === 'folga_compensada' ? (
                          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <Coffee className="w-3.5 h-3.5 shrink-0" />
                            <span>Folga compensada</span>
                          </div>
                        ) : (
                          <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {item.entryTime}–{item.lunchOut} / {item.lunchIn}–{item.exitTime}
                          </div>
                        )}
                        {item.note && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                            {item.note}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {item.type === 'folga_compensada'
                          ? '—'
                          : formatDuration(item.workedMinutes)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold whitespace-nowrap ${
                          item.deltaMinutes >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {formatDuration(item.deltaMinutes, true)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(item.id)}
                          aria-label={`Excluir registro de ${formatDatePtBr(item.date)}`}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
