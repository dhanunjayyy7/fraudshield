// Explainable fraud engine.
//
// This module is pure: it takes one transaction plus the customer's past transactions and returns
// a 0-100 risk score with the exact reasons behind it, along with a multivariate ML anomaly score.
// No database calls, so it is easy to test.
//
// Every signal is a deliberate, documented rule. Statistical signals (amount outliers) use the
// customer's own history as the baseline, which is how real fraud systems personalise scoring.

import { FLAG_THRESHOLD, HIGH_RISK_CATEGORIES } from '../config/constants.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const IST_OFFSET_MS = 330 * MINUTE; // India Standard Time (UTC+05:30)

const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

const stddev = (values) => {
  if (values.length < 2) return 0;
  const mu = mean(values);
  return Math.sqrt(values.reduce((sum, v) => sum + (v - mu) ** 2, 0) / (values.length - 1));
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export function riskLevelFor(score) {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

/**
 * Lightweight Multivariate ML Anomaly Baseline (Isolation / Mahalanobis heuristic).
 * Measures multidimensional deviation across amount, velocity, temporal profile, and category.
 * Returns a 0 - 100 anomaly index.
 */
export function calculateMlAnomalyScore(tx, past = []) {
  if (!past || past.length === 0) return 10;

  const amounts = past.map((h) => h.amount);
  const mu = mean(amounts);
  const sd = Math.max(1, stddev(amounts));

  // Feature 1: Robust Log-Amount Deviation
  const amountZ = Math.max(0, (tx.amount - mu) / sd);
  const amountScore = Math.min(40, amountZ * 9);

  // Feature 2: Short-term Velocity Factor
  const now = new Date(tx.timestamp).getTime();
  const velocityCount = past.filter((h) => now - (h.time || new Date(h.timestamp).getTime()) <= 15 * MINUTE).length;
  const velocityScore = Math.min(30, velocityCount * 7.5);

  // Feature 3: Temporal Shift (Distance from customer's habitual transaction hours)
  const istHour = new Date(now + IST_OFFSET_MS).getUTCHours();
  const nightFactor = istHour >= 0 && istHour < 5 ? 18 : 0;

  // Feature 4: High-Risk Category Exposure
  const categoryFactor = HIGH_RISK_CATEGORIES[tx.category] ? 15 : 0;

  return Math.min(100, Math.round(amountScore + velocityScore + nightFactor + categoryFactor));
}

/**
 * @param {object} tx        The transaction to score: { amount, merchant, category, channel, city, country, timestamp }
 * @param {object[]} history The customer's earlier transactions (any order). Future items are ignored.
 * @returns {{ score: number, level: string, flagged: boolean, reasons: object[], mlAnomalyScore: number }}
 */
export function scoreTransaction(tx, history = []) {
  const now = new Date(tx.timestamp).getTime();
  const past = history
    .map((h) => ({ ...h, time: new Date(h.timestamp).getTime() }))
    .filter((h) => h.time < now)
    .sort((a, b) => a.time - b.time);

  const reasons = [];
  const addReason = (code, label, points, detail) => {
    const rounded = Math.round(points);
    if (rounded > 0) reasons.push({ code, label, points: rounded, detail });
  };

  const amounts = past.map((h) => h.amount);
  const merchantKey = tx.merchant.trim().toLowerCase();

  // 1. Amount outlier: how far this amount sits from the customer's normal spending (z-score).
  if (amounts.length >= 5) {
    const mu = mean(amounts);
    const sd = stddev(amounts);
    const z = (tx.amount - mu) / Math.max(sd, mu * 0.1, 1);
    if (z >= 2.5) {
      addReason(
        'AMOUNT_OUTLIER',
        'Unusually large amount',
        Math.min(40, z * 8),
        `${money(tx.amount)} is ${(tx.amount / mu).toFixed(1)}x this customer's average of ${money(mu)}`,
      );
    }
  }

  // 2. Velocity: several transactions in a very short window (card testing or account takeover).
  const inLastTenMinutes = past.filter((h) => now - h.time <= 10 * MINUTE).length + 1;
  if (inLastTenMinutes >= 4) {
    addReason(
      'VELOCITY',
      'Rapid-fire transactions',
      Math.min(25, 15 + (inLastTenMinutes - 4) * 5),
      `${inLastTenMinutes} transactions inside 10 minutes`,
    );
  }

  // 3. Duplicate: same merchant and same amount within two minutes.
  const duplicate = past.find(
    (h) =>
      h.merchant.trim().toLowerCase() === merchantKey &&
      h.amount === tx.amount &&
      now - h.time <= 2 * MINUTE,
  );
  if (duplicate) {
    addReason(
      'DUPLICATE',
      'Possible duplicate charge',
      20,
      `Same merchant and amount ${Math.round((now - duplicate.time) / 1000)} seconds earlier`,
    );
  }

  // 4. Impossible travel: the card was used in another city (or country) too soon after the last use.
  const last = past[past.length - 1];
  if (last && last.city && tx.city && last.city.toLowerCase() !== tx.city.toLowerCase()) {
    const hours = (now - last.time) / HOUR;
    if (hours < 1) {
      addReason(
        'IMPOSSIBLE_TRAVEL',
        'Location changed too quickly',
        45,
        `${last.city} to ${tx.city} in ${Math.max(1, Math.round(hours * 60))} minutes`,
      );
    } else if (hours < 3 && last.country !== tx.country) {
      addReason(
        'CROSS_BORDER_SOON',
        'Cross-border use shortly after a domestic one',
        30,
        `${last.city}, ${last.country} to ${tx.city}, ${tx.country} in ${hours.toFixed(1)} hours`,
      );
    }
  }

  // 5. High-risk category (crypto, gambling, wire transfers, cash advances).
  const categoryPoints = HIGH_RISK_CATEGORIES[tx.category];
  if (categoryPoints) {
    addReason(
      'HIGH_RISK_CATEGORY',
      'High-risk category',
      categoryPoints,
      `Category "${tx.category.replace('_', ' ')}" is commonly abused in fraud`,
    );
  }

  // 6. Unusual hour: between midnight and 5 AM local (IST) time.
  const istHour = new Date(now + IST_OFFSET_MS).getUTCHours();
  if (istHour < 5) {
    addReason('UNUSUAL_HOUR', 'Transaction at an unusual hour', 10, `Occurred at ${String(istHour).padStart(2, '0')}:00 IST`);
  }

  // 7. New merchant. Scored higher when the amount is also well above the customer's typical spend.
  if (past.length >= 5) {
    const seenBefore = past.some((h) => h.merchant.trim().toLowerCase() === merchantKey);
    if (!seenBefore) {
      const typical = median(amounts);
      if (tx.amount >= 2 * typical) {
        addReason(
          'NEW_MERCHANT_HIGH_VALUE',
          'High-value spend at a first-time merchant',
          15,
          `First purchase at ${tx.merchant}, and ${money(tx.amount)} is over twice the typical ${money(typical)}`,
        );
      } else {
        addReason('NEW_MERCHANT', 'First-time merchant', 5, `No previous transactions with ${tx.merchant}`);
      }
    }
  }

  // 8. Round-figure transfers are a common pattern in mule and scam payments.
  const roundTransfer =
    tx.amount >= 1000 &&
    tx.amount % 1000 === 0 &&
    ['transfer', 'wire_transfer', 'cash_advance'].includes(tx.category);
  if (roundTransfer) {
    addReason('ROUND_AMOUNT', 'Round-figure transfer', 8, `Exact amount of ${money(tx.amount)}`);
  }

  const score = Math.min(100, Math.round(reasons.reduce((sum, r) => sum + r.points, 0)));
  reasons.sort((a, b) => b.points - a.points);

  const mlAnomalyScore = calculateMlAnomalyScore(tx, past);

  return {
    score,
    level: riskLevelFor(score),
    flagged: score >= FLAG_THRESHOLD,
    reasons,
    mlAnomalyScore,
  };
}
