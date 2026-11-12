import { Router } from 'express';
import Transaction from '../models/Transaction.js';
import { generateBriefing } from '../services/aiExplainer.js';
import { FLAG_THRESHOLD, RISK_LEVELS } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { parseUserId } from '../utils/validate.js';

const router = Router();
const DAY = 24 * 60 * 60 * 1000;

const isFlagged = { $gte: ['$riskScore', FLAG_THRESHOLD] };

/** Aggregates everything the dashboard shows, for one customer or for all customers. */
export async function buildSummary(userId) {
  const match = userId ? { userId } : {};
  const timelineStart = new Date(Date.now() - 13 * DAY);

  const [totalsRow, levelRows, signalRows, timelineRows] = await Promise.all([
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          transactions: { $sum: 1 },
          volume: { $sum: '$amount' },
          flagged: { $sum: { $cond: [{ $gte: ['$riskScore', FLAG_THRESHOLD] }, 1, 0] } },
          flaggedVolume: { $sum: { $cond: [isFlagged, '$amount', 0] } },
          confirmedVolume: { $sum: { $cond: [{ $eq: ['$status', 'confirmed_fraud'] }, '$amount', 0] } },
          pendingReview: { $sum: { $cond: [{ $eq: ['$status', 'under_review'] }, 1, 0] } },
          confirmedFraud: { $sum: { $cond: [{ $eq: ['$status', 'confirmed_fraud'] }, 1, 0] } },
          legitimate: { $sum: { $cond: [{ $eq: ['$status', 'legitimate'] }, 1, 0] } },
        },
      },
    ]),
    Transaction.aggregate([{ $match: match }, { $group: { _id: '$riskLevel', count: { $sum: 1 } } }]),
    Transaction.aggregate([
      { $match: { ...match, riskScore: { $gte: FLAG_THRESHOLD } } },
      { $unwind: '$reasons' },
      {
        $group: {
          _id: '$reasons.code',
          label: { $first: '$reasons.label' },
          count: { $sum: 1 },
          points: { $sum: '$reasons.points' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
    Transaction.aggregate([
      { $match: { ...match, timestamp: { $gte: timelineStart } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'Asia/Kolkata' } },
          transactions: { $sum: 1 },
          flagged: { $sum: { $cond: [{ $gte: ['$riskScore', FLAG_THRESHOLD] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const { _id, ...totals } = totalsRow[0] ?? {
    transactions: 0,
    volume: 0,
    flagged: 0,
    flaggedVolume: 0,
    confirmedVolume: 0,
    pendingReview: 0,
    confirmedFraud: 0,
    legitimate: 0,
  };
  const reviewed = totals.confirmedFraud + totals.legitimate;

  const byLevel = Object.fromEntries(RISK_LEVELS.map((level) => [level, 0]));
  for (const row of levelRows) byLevel[row._id] = row.count;

  // Build 14 consecutive IST days so the chart has no gaps.
  const byDay = new Map(timelineRows.map((row) => [row._id, row]));
  const timeline = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.now() - (13 - i) * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const row = byDay.get(date);
    return { date, transactions: row?.transactions ?? 0, flagged: row?.flagged ?? 0 };
  });

  return {
    scope: userId ?? 'all',
    totals: {
      ...totals,
      flaggedRate: totals.transactions ? Math.round((totals.flagged / totals.transactions) * 1000) / 10 : 0,
      // Of the flags an analyst has reviewed, how many were real fraud.
      precision: reviewed ? Math.round((totals.confirmedFraud / reviewed) * 1000) / 10 : null,
    },
    byLevel,
    topSignals: signalRows.map((row) => ({
      code: row._id,
      label: row.label,
      count: row.count,
      points: row.points,
    })),
    timeline,
  };
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    res.json(await buildSummary(parseUserId(req.query.userId)));
  }),
);

router.get(
  '/briefing',
  asyncHandler(async (req, res) => {
    const summary = await buildSummary(parseUserId(req.query.userId));
    const briefing = await generateBriefing(summary);
    res.json({ ...briefing, generatedAt: new Date() });
  }),
);

export default router;
