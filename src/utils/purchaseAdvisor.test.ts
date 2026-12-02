import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePurchase } from './purchaseAdvisor';
import { DEFAULT_CONFIG } from './storage';

test('evaluatePurchase approves essential daily low-impact tool', () => {
  const res = evaluatePurchase(
    {
      itemName: 'Marmita térmica elétrica',
      price: 120,
      category: 'saude',
      urgency: 5,
      frequency: 'diario',
      alreadyHasAlternative: 'nao',
      paymentImpact: 'avista_folga',
    },
    DEFAULT_CONFIG,
    '2026-12-02T10:00:00.000Z'
  );

  assert.equal(res.verdict, 'comprar');
  assert.ok(res.score >= 72);
  assert.ok(res.workHoursCost > 0);
});

test('evaluatePurchase rejects redundant budget-straining impulse purchase', () => {
  const res = evaluatePurchase(
    {
      itemName: 'Relógio de coleção caro',
      price: 1800,
      category: 'lazer',
      urgency: 1,
      frequency: 'esporadico',
      alreadyHasAlternative: 'sim',
      paymentImpact: 'aperta_orcamento',
    },
    DEFAULT_CONFIG,
    '2026-12-02T10:00:00.000Z'
  );

  assert.equal(res.verdict, 'nao_comprar');
  assert.ok(res.score < 45);
});

test('evaluatePurchase recommends 72h cooldown for moderate discretionary item', () => {
  const res = evaluatePurchase(
    {
      itemName: 'Teclado mecânico novo',
      price: 450,
      category: 'trabalho',
      urgency: 3,
      frequency: 'diario',
      alreadyHasAlternative: 'parcial',
      paymentImpact: 'parcelado_ok',
    },
    DEFAULT_CONFIG,
    '2026-12-02T10:00:00.000Z'
  );

  assert.equal(res.verdict, 'esperar');
  assert.equal(res.status, 'quarentena');
  assert.ok(res.cooldownUntil !== undefined);
});
