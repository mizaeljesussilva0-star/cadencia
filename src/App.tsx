import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  Droplets,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  Moon,
  Download,
  Upload,
  MapPin,
} from 'lucide-react';
import type {
  AppState,
  PurchaseEvaluation,
  PurchaseItemStatus,
  ScheduleConfig,
  TimeEntry,
} from './types';
import {
  formatDuration,
  formatMinutesToTime,
  generateDailyRoutine,
  parseTimeToMinutes,
} from './utils/routineEngine';
import { computeWorkedAndDelta, summarizeTimeBank } from './utils/timeBank';
import {
  getTodayIso,
  loadAppState,
  saveAppState,
} from './utils/storage';
import { formatWeekdayShortPtBr } from './utils/formatters';
import { OverviewView } from './components/OverviewView';
import { RoutineView } from './components/RoutineView';
import { TimeBankView } from './components/TimeBankView';
import { HealthWaterView } from './components/HealthWaterView';
import { PurchaseAdvisorView } from './components/PurchaseAdvisorView';
import { CommuteMapView } from './components/CommuteMapView';
import { ScheduleConfigModal } from './components/ScheduleConfigModal';

type TabId = 'visao' | 'rotina' | 'banco' | 'saude' | 'compras' | 'trajeto';

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'visao', label: 'Visão Geral', mobileLabel: 'Início', icon: LayoutDashboard },
  { id: 'rotina', label: 'Rotina & Pausas', mobileLabel: 'Rotina', icon: Clock },
  { id: 'banco', label: 'Banco de Horas', mobileLabel: 'Banco', icon: CalendarCheck },
  { id: 'saude', label: 'Saúde & Água', mobileLabel: 'Saúde', icon: Droplets },
  { id: 'compras', label: 'Decisor de Compras', mobileLabel: 'Compras', icon: ShoppingBag },
  { id: 'trajeto', label: 'Trajeto & Mapa', mobileLabel: 'Mapa', icon: MapPin },
];

const THEME_STORAGE_KEY = 'cadencia_theme_v1';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('visao');
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  });
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [currentTimeStr, setCurrentTimeStr] = useState<string>(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setCurrentTimeStr(
        `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`
      );
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIso = getTodayIso();
  const routine = useMemo(() => generateDailyRoutine(state.config), [state.config]);
  const timeBank = useMemo(
    () => summarizeTimeBank(state.timeEntries, state.config, todayIso),
    [state.timeEntries, state.config, todayIso]
  );

  const showNotice = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const handleSaveConfig = (nextConfig: ScheduleConfig) => {
    setState((prev) => ({ ...prev, config: nextConfig }));
    showNotice('Horários e metas atualizados. Rotina e hidratação recalculadas.');
  };

  const handleToggleBlock = (blockId: string) => {
    setState((prev) => {
      const exists = prev.dailyProgress.completedBlockIds.includes(blockId);
      const nextIds = exists
        ? prev.dailyProgress.completedBlockIds.filter((id) => id !== blockId)
        : [...prev.dailyProgress.completedBlockIds, blockId];
      return {
        ...prev,
        dailyProgress: {
          ...prev.dailyProgress,
          date: todayIso,
          completedBlockIds: nextIds,
        },
      };
    });
  };

  const handleToggleDose = (doseId: string) => {
    setState((prev) => {
      const exists = prev.dailyProgress.completedDoseIds.includes(doseId);
      const nextIds = exists
        ? prev.dailyProgress.completedDoseIds.filter((id) => id !== doseId)
        : [...prev.dailyProgress.completedDoseIds, doseId];
      return {
        ...prev,
        dailyProgress: {
          ...prev.dailyProgress,
          date: todayIso,
          completedDoseIds: nextIds,
        },
      };
    });
  };

  const handleAddExtraWater = (ml: number) => {
    setState((prev) => ({
      ...prev,
      dailyProgress: {
        ...prev.dailyProgress,
        date: todayIso,
        extraWaterMl: prev.dailyProgress.extraWaterMl + ml,
      },
    }));
  };

  const handleResetExtraWater = () => {
    setState((prev) => ({
      ...prev,
      dailyProgress: {
        ...prev.dailyProgress,
        date: todayIso,
        extraWaterMl: 0,
      },
    }));
  };

  const handleResetDayProgress = () => {
    setState((prev) => ({
      ...prev,
      dailyProgress: {
        date: todayIso,
        completedBlockIds: [],
        completedDoseIds: [],
        extraWaterMl: 0,
      },
    }));
  };

  const handleAddTimeEntry = (entry: TimeEntry) => {
    setState((prev) => ({
      ...prev,
      timeEntries: [entry, ...prev.timeEntries],
    }));
    showNotice('Registro salvo no banco de horas.');
  };

  const handleDeleteTimeEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      timeEntries: prev.timeEntries.filter((e) => e.id !== id),
    }));
  };

  const handleQuickClockToday = () => {
    const lunchOut = state.config.lunchStart;
    const lunchIn = formatMinutesToTime(
      parseTimeToMinutes(state.config.lunchStart) +
        state.config.lunchDurationMinutes
    );
    const exitTime = routine.bankExitTime;
    const calc = computeWorkedAndDelta(
      'trabalho',
      state.config.workStart,
      lunchOut,
      lunchIn,
      exitTime,
      state.config.dailyTargetMinutes
    );

    const entry: TimeEntry = {
      id: `entry-${Date.now()}`,
      date: todayIso,
      type: 'trabalho',
      entryTime: state.config.workStart,
      lunchOut,
      lunchIn,
      exitTime,
      workedMinutes: calc.workedMinutes,
      deltaMinutes: calc.deltaMinutes,
      note: 'Registro rápido pela rotina planejada',
    };

    handleAddTimeEntry(entry);
    setActiveTab('banco');
  };

  const handleAddPurchase = (item: PurchaseEvaluation) => {
    setState((prev) => ({
      ...prev,
      purchases: [item, ...prev.purchases],
    }));
  };

  const handleUpdatePurchaseStatus = (id: string, status: PurchaseItemStatus) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) => (p.id === id ? { ...p, status } : p)),
    }));
  };

  const handleDeletePurchase = (id: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.filter((p) => p.id !== id),
    }));
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cadencia-backup-${todayIso}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showNotice('Backup exportado com sucesso.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed && parsed.config && Array.isArray(parsed.timeEntries)) {
          setState((prev) => ({
            ...prev,
            ...parsed,
            commute: parsed.commute ?? prev.commute,
          }));
          showNotice('Backup restaurado com sucesso.');
        } else {
          showNotice('Arquivo de backup inválido.');
        }
      } catch {
        showNotice('Não foi possível ler o arquivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            Cadência
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar bottom summary + backup & theme */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Turno hoje</span>
              <span className="font-mono tabular-nums">
                {state.config.workStart}–{routine.bankExitTime}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200 font-medium">
              <span>Saldo banco</span>
              <span className="font-mono tabular-nums">
                {formatDuration(timeBank.totalBalanceMinutes, true)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Claro' : 'Escuro'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              aria-label="Exportar backup em JSON"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center"
              title="Exportar backup JSON"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Importar backup em JSON"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center"
              title="Importar backup JSON"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportBackup}
        className="hidden"
        aria-hidden="true"
      />

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Top Bar (Desktop 64px / Mobile 52px) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
              Cadência
            </span>
            <span className="hidden lg:inline text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeNavMeta.label}
            </span>
            <span aria-hidden="true" className="hidden lg:inline text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 capitalize whitespace-nowrap">
              {formatWeekdayShortPtBr(todayIso)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setIsConfigOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Configurar Horários</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-5">
          {feedbackBanner && (
            <div
              role="status"
              className="rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 px-4 py-3 text-xs sm:text-sm font-medium text-teal-900 dark:text-teal-200"
            >
              {feedbackBanner}
            </div>
          )}

          {activeTab === 'visao' && (
            <OverviewView
              config={state.config}
              routine={routine}
              timeBank={timeBank}
              purchases={state.purchases}
              progress={state.dailyProgress}
              currentTimeStr={currentTimeStr}
              onToggleBlock={handleToggleBlock}
              onToggleDose={handleToggleDose}
              onQuickClockToday={handleQuickClockToday}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenConfig={() => setIsConfigOpen(true)}
            />
          )}

          {activeTab === 'rotina' && (
            <RoutineView
              config={state.config}
              routine={routine}
              progress={state.dailyProgress}
              onToggleBlock={handleToggleBlock}
              onResetDayProgress={handleResetDayProgress}
              onOpenConfig={() => setIsConfigOpen(true)}
            />
          )}

          {activeTab === 'banco' && (
            <TimeBankView
              config={state.config}
              entries={state.timeEntries}
              summary={timeBank}
              onAddEntry={handleAddTimeEntry}
              onDeleteEntry={handleDeleteTimeEntry}
            />
          )}

          {activeTab === 'saude' && (
            <HealthWaterView
              config={state.config}
              routine={routine}
              progress={state.dailyProgress}
              onToggleDose={handleToggleDose}
              onAddExtraWater={handleAddExtraWater}
              onResetExtraWater={handleResetExtraWater}
              onOpenConfig={() => setIsConfigOpen(true)}
            />
          )}

          {activeTab === 'compras' && (
            <PurchaseAdvisorView
              config={state.config}
              purchases={state.purchases}
              onAddPurchase={handleAddPurchase}
              onUpdateStatus={handleUpdatePurchaseStatus}
              onDeletePurchase={handleDeletePurchase}
            />
          )}

          {activeTab === 'trajeto' && (
            <CommuteMapView
              commute={state.commute}
              currentTimeStr={currentTimeStr}
              onUpdateCommute={(next) =>
                setState((prev) => ({ ...prev, commute: next }))
              }
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (64px) — combined with 52px top bar = 116px (< 15% of 844px) */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-6 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                active
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-tight whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      <ScheduleConfigModal
        isOpen={isConfigOpen}
        config={state.config}
        onClose={() => setIsConfigOpen(false)}
        onSave={handleSaveConfig}
        onExportBackup={handleExportBackup}
        onTriggerImport={() => fileInputRef.current?.click()}
      />
    </div>
  );
}
