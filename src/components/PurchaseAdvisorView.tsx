import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  PiggyBank,
} from 'lucide-react';
import type {
  AlternativeStatus,
  PaymentImpact,
  PurchaseCategory,
  PurchaseEvaluation,
  PurchaseInput,
  PurchaseItemStatus,
  ScheduleConfig,
  UsageFrequency,
} from '../types';
import { calculateHourlyRate, evaluatePurchase } from '../utils/purchaseAdvisor';
import { formatCurrencyBrl } from '../utils/formatters';

interface PurchaseAdvisorViewProps {
  config: ScheduleConfig;
  purchases: PurchaseEvaluation[];
  onAddPurchase: (item: PurchaseEvaluation) => void;
  onUpdateStatus: (id: string, status: PurchaseItemStatus) => void;
  onDeletePurchase: (id: string) => void;
}

const VERDICT_META = {
  comprar: {
    label: 'Comprar agora',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    borderClass: 'border-emerald-200 dark:border-emerald-800',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/30',
    icon: CheckCircle2,
  },
  esperar: {
    label: 'Esperar 72 horas',
    textClass: 'text-amber-700 dark:text-amber-400',
    borderClass: 'border-amber-200 dark:border-amber-800',
    bgClass: 'bg-amber-50 dark:bg-amber-950/30',
    icon: Clock,
  },
  nao_comprar: {
    label: 'Não comprar agora',
    textClass: 'text-red-700 dark:text-red-400',
    borderClass: 'border-red-200 dark:border-red-800',
    bgClass: 'bg-red-50 dark:bg-red-950/30',
    icon: ShieldAlert,
  },
} as const;

export const PurchaseAdvisorView: React.FC<PurchaseAdvisorViewProps> = ({
  config,
  purchases,
  onAddPurchase,
  onUpdateStatus,
  onDeletePurchase,
}) => {
  const [itemName, setItemName] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [category, setCategory] = useState<PurchaseCategory>('trabalho');
  const [urgency, setUrgency] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [frequency, setFrequency] = useState<UsageFrequency>('semanal');
  const [alreadyHasAlternative, setAlreadyHasAlternative] =
    useState<AlternativeStatus>('nao');
  const [paymentImpact, setPaymentImpact] =
    useState<PaymentImpact>('avista_folga');
  const [filter, setFilter] = useState<'todos' | PurchaseItemStatus>('todos');
  const [error, setError] = useState<string | null>(null);

  const hourlyRate = calculateHourlyRate(config);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(priceStr.replace(',', '.'));
    if (!itemName.trim()) {
      setError('Informe o nome do produto ou compra que está avaliando.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Informe um preço válido maior que zero.');
      return;
    }

    setError(null);
    const input: PurchaseInput = {
      itemName: itemName.trim(),
      price: numericPrice,
      category,
      urgency,
      frequency,
      alreadyHasAlternative,
      paymentImpact,
    };

    const result = evaluatePurchase(input, config);
    onAddPurchase(result);
    setItemName('');
    setPriceStr('');
  };

  const totalSaved = purchases
    .filter((p) => p.status === 'desistido')
    .reduce((s, p) => s + p.price, 0);

  const totalSpent = purchases
    .filter((p) => p.status === 'comprado')
    .reduce((s, p) => s + p.price, 0);

  const visiblePurchases =
    filter === 'todos' ? purchases : purchases.filter((p) => p.status === filter);

  return (
    <div className="space-y-6">
      {/* Top financial metrics strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Valor da sua hora de trabalho
          </div>
          <div className="text-xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-1">
            {formatCurrencyBrl(hourlyRate)}/h
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Teto livre mensal: {formatCurrencyBrl(config.monthlyNonEssentialBudget)}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Economia por desistência</span>
            <PiggyBank className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-xl font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            {formatCurrencyBrl(totalSaved)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Compras filtradas antes do impulso
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Compras aprovadas / realizadas
          </div>
          <div className="text-xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-1">
            {formatCurrencyBrl(totalSpent)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {Math.round(
              (totalSpent / Math.max(1, config.monthlyNonEssentialBudget)) * 100
            )}
            % do teto mensal utilizado
          </div>
        </div>
      </section>

      {/* Form + Evaluations List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Devo Comprar Isso?
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preencha os critérios reais para calcular horas de trabalho e viabilidade.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                O que você quer comprar?
              </span>
              <input
                type="text"
                placeholder="Ex: Cadeira ergonômica ou Relógio"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Preço (R$)
                </span>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  placeholder="250.00"
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Categoria
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PurchaseCategory)}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="trabalho">Trabalho / Produtividade</option>
                  <option value="saude">Saúde / Ergonomia</option>
                  <option value="casa">Casa / Rotina</option>
                  <option value="lazer">Lazer / Desejo</option>
                </select>
              </label>
            </div>

            <div className="space-y-1.5 text-xs">
              <span className="block font-medium text-slate-700 dark:text-slate-300">
                Urgência / Necessidade real (1 = impulso, 5 = essencial)
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setUrgency(lvl)}
                    aria-pressed={urgency === lvl}
                    className={`min-h-[42px] rounded-lg font-mono tabular-nums text-sm font-semibold border transition-colors ${
                      urgency === lvl
                        ? 'bg-teal-700 text-white border-teal-700 dark:bg-teal-600 dark:border-teal-600'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Frequência de uso
                </span>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as UsageFrequency)}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="diario">Diário</option>
                  <option value="semanal">Semanal</option>
                  <option value="mensal">Mensal</option>
                  <option value="esporadico">Esporádico / Raro</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Já tem algo que resolve?
                </span>
                <select
                  value={alreadyHasAlternative}
                  onChange={(e) =>
                    setAlreadyHasAlternative(e.target.value as AlternativeStatus)
                  }
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="nao">Não tenho nada similar</option>
                  <option value="parcial">Tenho alternativa parcial</option>
                  <option value="sim">Sim, já tenho funcional</option>
                </select>
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Impacto no pagamento
              </span>
              <select
                value={paymentImpact}
                onChange={(e) =>
                  setPaymentImpact(e.target.value as PaymentImpact)
                }
                className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="avista_folga">À vista sem afetar reserva</option>
                <option value="parcelado_ok">Parcelado confortável no mês</option>
                <option value="aperta_orcamento">Vai apertar o mês ou usar reserva</option>
              </select>
            </label>

            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Analisar Compra</span>
            </button>
          </form>
        </section>

        {/* Results & 72h Quarantine */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Análises & Quarentena 72h ({visiblePurchases.length})
            </h3>
            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto"
              role="tablist"
              aria-label="Filtrar avaliações de compra"
            >
              {(
                [
                  { id: 'todos', label: 'Todas' },
                  { id: 'quarentena', label: 'Quarentena' },
                  { id: 'comprado', label: 'Comprados' },
                  { id: 'desistido', label: 'Desistidos' },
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
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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
          </div>

          {visiblePurchases.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Nenhuma análise nesta lista.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use o formulário ao lado antes de fechar qualquer compra para saber o custo em horas de trabalho.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visiblePurchases.map((item) => {
                const meta = VERDICT_META[item.verdict];
                const VerdictIcon = meta.icon;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrencyBrl(item.price)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {item.workHoursCost.toFixed(1)}h de trabalho
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Índice {item.score}/100</span>
                        </div>
                        <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                          {item.itemName}
                        </h4>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                      >
                        <VerdictIcon className="w-4 h-4 shrink-0" />
                        <span>{meta.label}</span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200">
                      {item.recommendation}
                    </p>

                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                      {item.reasons.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Status:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {item.status === 'quarentena'
                            ? 'Em quarentena (72h)'
                            : item.status === 'comprado'
                            ? 'Comprado'
                            : item.status === 'desistido'
                            ? 'Desistiu (Economia)'
                            : 'Avaliado'}
                        </strong>
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.status !== 'desistido' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item.id, 'desistido')}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                          >
                            Desistir (Economizar)
                          </button>
                        )}
                        {item.status !== 'comprado' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item.id, 'comprado')}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            Marcar Comprado
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeletePurchase(item.id)}
                          aria-label={`Remover análise de ${item.itemName}`}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
