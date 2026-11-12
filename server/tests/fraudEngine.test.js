import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scoreTransaction, riskLevelFor } from '../src/services/fraudEngine.js';

const DAY = 24 * 60 * 60 * 1000;
const BASE = Date.parse('2026-03-02T06:30:00Z'); // 12:00 IST

// Build a customer's history: `count` ordinary purchases spread across previous days, in one city.
function normalHistory(count = 12, amount = 500, city = 'Hyderabad') {
  return Array.from({ length: count }, (_, i) => ({
    amount: amount + (i % 3) * 50,
    merchant: ['Big Basket', 'Swiggy', 'Uber'][i % 3],
    category: 'groceries',
    city,
    country: 'IN',
    timestamp: new Date(BASE - (i + 1) * DAY),
  }));
}

const tx = (overrides = {}) => ({
  amount: 520,
  merchant: 'Big Basket',
  category: 'groceries',
  channel: 'pos',
  city: 'Hyderabad',
  country: 'IN',
  timestamp: new Date(BASE),
  ...overrides,
});

const codes = (result) => result.reasons.map((r) => r.code);

describe('scoreTransaction', () => {
  it('scores an ordinary purchase as low risk and does not flag it', () => {
    const result = scoreTransaction(tx(), normalHistory());
    assert.equal(result.level, 'low');
    assert.equal(result.flagged, false);
    assert.deepEqual(codes(result), []);
  });

  it('flags an amount far above the customer baseline', () => {
    const result = scoreTransaction(tx({ amount: 25000 }), normalHistory());
    assert.ok(codes(result).includes('AMOUNT_OUTLIER'));
    assert.equal(result.flagged, true);
  });

  it('detects rapid-fire transactions inside ten minutes', () => {
    const history = [
      { amount: 999, merchant: 'Gift Store', category: 'shopping', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 1 * 60_000) },
      { amount: 999, merchant: 'Gift Store', category: 'shopping', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 3 * 60_000) },
      { amount: 999, merchant: 'Gift Store', category: 'shopping', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 5 * 60_000) },
    ];
    const result = scoreTransaction(tx({ amount: 999, merchant: 'Gift Store', category: 'shopping' }), history);
    assert.ok(codes(result).includes('VELOCITY'));
  });

  it('flags a card used in another city minutes after a local purchase', () => {
    const history = [
      { amount: 400, merchant: 'Uber', category: 'travel', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 20 * 60_000) },
    ];
    const result = scoreTransaction(tx({ city: 'Dubai', country: 'AE', merchant: 'Duty Free' }), history);
    assert.ok(codes(result).includes('IMPOSSIBLE_TRAVEL'));
    assert.equal(result.flagged, true);
  });

  it('adds points for crypto and gambling categories', () => {
    const result = scoreTransaction(tx({ category: 'crypto', merchant: 'CoinSwitch', amount: 2000 }), normalHistory());
    assert.ok(codes(result).includes('HIGH_RISK_CATEGORY'));
    assert.ok(result.score >= 25);
  });

  it('marks transactions between midnight and 5 AM IST as an unusual hour', () => {
    // 2026-03-02 21:00 UTC is 02:30 IST on 3 March.
    const result = scoreTransaction(tx({ timestamp: new Date('2026-03-02T21:00:00Z') }), normalHistory());
    assert.ok(codes(result).includes('UNUSUAL_HOUR'));
  });

  it('ignores history that happened after the transaction', () => {
    const future = [{ amount: 1, merchant: 'X', category: 'other', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE + DAY) }];
    const result = scoreTransaction(tx(), future);
    assert.equal(result.level, 'low');
  });

  it('keeps the score within 0 to 100 when many signals fire together', () => {
    const history = [
      { amount: 50, merchant: 'Uber', category: 'travel', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 2 * 60_000) },
      { amount: 50, merchant: 'Uber', category: 'travel', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 3 * 60_000) },
      { amount: 50, merchant: 'Uber', category: 'travel', city: 'Hyderabad', country: 'IN', timestamp: new Date(BASE - 4 * 60_000) },
      ...normalHistory(10, 300),
    ];
    const result = scoreTransaction(
      tx({ amount: 90000, merchant: 'Offshore Wire', category: 'wire_transfer', city: 'Lagos', country: 'NG', timestamp: new Date('2026-03-02T21:00:00Z') }),
      history,
    );
    assert.ok(result.score <= 100, `score ${result.score} exceeds 100`);
    assert.ok(result.score >= 75, `expected critical-range score, got ${result.score}`);
    assert.equal(result.level, 'critical');
  });

  it('sorts reasons from largest to smallest contribution', () => {
    const result = scoreTransaction(tx({ category: 'crypto', amount: 60000 }), normalHistory());
    const points = result.reasons.map((r) => r.points);
    assert.deepEqual([...points].sort((a, b) => b - a), points);
  });
});

describe('riskLevelFor', () => {
  it('maps scores to the four risk bands', () => {
    assert.equal(riskLevelFor(0), 'low');
    assert.equal(riskLevelFor(25), 'medium');
    assert.equal(riskLevelFor(50), 'high');
    assert.equal(riskLevelFor(75), 'critical');
  });
});
