// Generates ~90 days of realistic transactions for three demo customers.
// Each transaction is scored by the real fraud engine in order, so the flags, reasons and
// review decisions in the demo are exactly what the live system would produce.
// The random generator is seeded, so every run produces the same demo data.

import Transaction from '../models/Transaction.js';
import { CUSTOMERS, FLAG_THRESHOLD } from '../config/constants.js';
import { scoreTransaction } from '../services/fraudEngine.js';
import { templateExplanation } from '../services/aiExplainer.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 330 * MINUTE;

// Deterministic PRNG (mulberry32), so the demo data never changes between runs.
function createRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [merchant, category, min amount, max amount, channel]
const PROFILES = {
  'CUST-1001': {
    homeCity: 'Hyderabad',
    perDay: 1.6,
    merchants: [
      ['BigBasket', 'groceries', 300, 2500, 'online'],
      ['Swiggy', 'dining', 150, 900, 'online'],
      ['Uber', 'travel', 80, 600, 'upi'],
      ['Airtel Recharge', 'utilities', 199, 599, 'upi'],
      ['Amazon', 'shopping', 400, 6000, 'online'],
      ['Indian Oil', 'fuel', 800, 3000, 'pos'],
      ['Netflix', 'entertainment', 199, 649, 'online'],
      ['Apollo Pharmacy', 'healthcare', 150, 1800, 'pos'],
    ],
  },
  'CUST-1002': {
    homeCity: 'Chennai',
    perDay: 1.4,
    merchants: [
      ['Metro Wholesale', 'groceries', 2000, 15000, 'pos'],
      ['Zomato', 'dining', 300, 1500, 'online'],
      ['Flipkart', 'shopping', 600, 8000, 'online'],
      ['Supplier Payout', 'transfer', 15000, 90000, 'transfer'],
      ['Shell Fuel', 'fuel', 1500, 4000, 'pos'],
      ['Tally Cloud', 'utilities', 999, 2999, 'online'],
    ],
  },
  'CUST-1003': {
    homeCity: 'Bengaluru',
    perDay: 1.2,
    merchants: [
      ['Canteen Cafe', 'dining', 60, 250, 'upi'],
      ['Rapido', 'travel', 40, 250, 'upi'],
      ['Myntra', 'shopping', 500, 2500, 'online'],
      ['BookMyShow', 'entertainment', 200, 800, 'online'],
      ['Spotify', 'entertainment', 119, 179, 'online'],
      ['Jio Recharge', 'utilities', 239, 749, 'upi'],
      ['Zepto', 'groceries', 150, 900, 'online'],
    ],
  },
};

function generateCustomerTransactions(customer, rand) {
  const profile = PROFILES[customer.id];
  const rows = [];
  // Anchor the 90-day window on today's IST midnight, so the demo always looks current.
  const now = Date.now();
  const ist = new Date(now + IST_OFFSET_MS);
  const startOfToday = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS;
  const days = 90;
  const anchor = startOfToday - (days - 1) * DAY;

  // Ordinary spending across the period.
  for (let d = 0; d < days; d++) {
    const count = Math.floor(rand() * profile.perDay * 2.2);
    for (let i = 0; i < count; i++) {
      const [merchant, category, min, max, channel] = profile.merchants[Math.floor(rand() * profile.merchants.length)];
      const hour = 8 + rand() * 14; // 08:00 to 22:00 IST
      rows.push({
        userId: customer.id,
        amount: Math.round(min + rand() * (max - min)),
        merchant,
        category,
        channel,
        city: profile.homeCity,
        country: 'IN',
        timestamp: new Date(anchor + d * DAY + hour * 60 * MINUTE),
      });
    }
  }

  // Injected fraud-like events, spread over the period.
  const eventCount = 9;
  for (let e = 0; e < eventCount; e++) {
    const day = 3 + Math.floor(rand() * (days - 6));
    const base = anchor + day * DAY;
    const kind = ['spike', 'night_crypto', 'burst', 'travel', 'wire'][e % 5];

    if (kind === 'spike') {
      rows.push({
        userId: customer.id, amount: Math.round(profile.merchants[0][3] * (3 + rand() * 3)), merchant: 'Electronics Hub',
        category: 'shopping', channel: 'online', city: profile.homeCity, country: 'IN',
        timestamp: new Date(base + 13 * 60 * MINUTE),
      });
    } else if (kind === 'night_crypto') {
      rows.push({
        userId: customer.id, amount: Math.round(20000 + rand() * 30000), merchant: 'CoinSwitch',
        category: 'crypto', channel: 'online', city: profile.homeCity, country: 'IN',
        timestamp: new Date(base + 2.5 * 60 * MINUTE),
      });
    } else if (kind === 'burst') {
      for (let k = 0; k < 5; k++) {
        rows.push({
          userId: customer.id, amount: 4999, merchant: 'GiftCard Global', category: 'shopping',
          channel: 'online', city: profile.homeCity, country: 'IN',
          timestamp: new Date(base + 14 * 60 * MINUTE + k * 90 * 1000),
        });
      }
    } else if (kind === 'travel') {
      const t = base + 19 * 60 * MINUTE;
      // A purchase at home 20 minutes earlier makes the Dubai swipe a genuine impossible-travel case.
      rows.push({
        userId: customer.id, amount: 350, merchant: 'Uber', category: 'travel', channel: 'upi',
        city: profile.homeCity, country: 'IN', timestamp: new Date(t - 20 * MINUTE),
      });
      rows.push({
        userId: customer.id, amount: 25000, merchant: 'Duty Free Dubai', category: 'shopping', channel: 'pos',
        city: 'Dubai', country: 'AE', timestamp: new Date(t + 35 * MINUTE),
      });
    } else {
      rows.push({
        userId: customer.id, amount: 90000, merchant: 'Unverified Payee', category: 'wire_transfer',
        channel: 'transfer', city: profile.homeCity, country: 'IN',
        timestamp: new Date(base + 1 * 60 * MINUTE),
      });
    }
  }

  // Drop anything that would sit in the future relative to now.
  return rows.filter((r) => r.timestamp.getTime() <= now);
}

/**
 * Replaces the demo data with a fresh, fully scored dataset.
 * @returns {Promise<{ inserted: number, flagged: number, confirmedFraud: number, legitimate: number }>}
 */
export async function seedDatabase({ reset = true } = {}) {
  const rand = createRandom(20260306);
  const all = CUSTOMERS.flatMap((customer) => generateCustomerTransactions(customer, rand));

  // Score in time order per customer so each transaction only sees its own past.
  const docs = [];
  for (const customer of CUSTOMERS) {
    const rows = all
      .filter((r) => r.userId === customer.id)
      .sort((a, b) => a.timestamp - b.timestamp);

    const scored = [];
    for (const row of rows) {
      const risk = scoreTransaction(row, scored);
      const item = {
        ...row,
        currency: 'INR',
        riskScore: risk.score,
        riskLevel: risk.level,
        mlAnomalyScore: risk.mlAnomalyScore || 0,
        reasons: risk.reasons,
        status: risk.flagged ? 'under_review' : 'cleared',
      };
      scored.push(item);
      docs.push({ item, risk });
    }
  }

  // Review most flags so the dashboard shows precision. Higher-scoring flags are more often real fraud.
  const rand2 = createRandom(7);
  let confirmedFraud = 0;
  let legitimate = 0;
  for (const { item, risk } of docs) {
    if (!risk.flagged) continue;
    if (rand2() < 0.75) {
      const isFraud = rand2() < (risk.score >= 60 ? 0.85 : 0.35);
      item.status = isFraud ? 'confirmed_fraud' : 'legitimate';
      item.reviewNote = isFraud ? 'Confirmed with the customer. Card blocked.' : 'Customer confirmed the purchase.';
      item.reviewedAt = new Date(item.timestamp.getTime() + 2 * 60 * 60 * 1000);
      if (isFraud) confirmedFraud++;
      else legitimate++;
    }
    item.aiExplanation = templateExplanation(item, risk);
    item.explanationSource = 'rules';
  }

  if (reset) await Transaction.deleteMany({});
  await Transaction.insertMany(docs.map((d) => d.item), { ordered: true });

  return {
    inserted: docs.length,
    flagged: docs.filter((d) => d.risk.score >= FLAG_THRESHOLD).length,
    confirmedFraud,
    legitimate,
  };
}
