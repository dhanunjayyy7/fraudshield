import { Router } from 'express';
import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import { scoreTransaction } from '../services/fraudEngine.js';
import { explainTransaction } from '../services/aiExplainer.js';
import { HttpError, clampInt, parseUserId, validateReview, validateTransaction } from '../utils/validate.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { FLAG_THRESHOLD, RISK_LEVELS, STATUSES } from '../config/constants.js';

const router = Router();
const HISTORY_DAYS = 90;
const HISTORY_LIMIT = 500;

// Score a new transaction, store it, and explain it if it needs review.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { value, errors } = validateTransaction(req.body);
    if (errors) throw new HttpError(400, 'Validation failed', errors);

    const timestamp = value.timestamp ?? new Date();
    const since = new Date(timestamp.getTime() - HISTORY_DAYS * 24 * 60 * 60 * 1000);

    const history = await Transaction.find({
      userId: value.userId,
      timestamp: { $gte: since, $lt: timestamp },
    })
      .sort({ timestamp: 1 })
      .limit(HISTORY_LIMIT)
      .lean();

    const risk = scoreTransaction({ ...value, timestamp }, history);

    const doc = await Transaction.create({
      ...value,
      timestamp,
      riskScore: risk.score,
      riskLevel: risk.level,
      mlAnomalyScore: risk.mlAnomalyScore || 0,
      reasons: risk.reasons,
      status: risk.flagged ? 'under_review' : 'cleared',
    });

    if (risk.flagged) {
      const explanation = await explainTransaction(doc, risk);
      doc.aiExplanation = explanation.text;
      doc.explanationSource = explanation.source;
      await doc.save();
    }

    res.status(201).json({ transaction: doc, risk });
  }),
);

// List transactions with filters and pagination. Highest-risk and newest first.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    const userId = parseUserId(req.query.userId);
    if (userId) filter.userId = userId;
    if (RISK_LEVELS.includes(req.query.level)) filter.riskLevel = req.query.level;
    if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.flagged === 'true') filter.riskScore = { $gte: FLAG_THRESHOLD };

    const page = clampInt(req.query.page, 1, 100_000, 1);
    const limit = clampInt(req.query.limit, 1, 100, 20);

    const [items, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  }),
);

// Analyst decision on a flagged transaction. This also gives the model real labels to measure precision.
router.patch(
  '/:id/review',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid transaction id');

    const { value, errors } = validateReview(req.body);
    if (errors) throw new HttpError(400, 'Validation failed', errors);

    const tx = await Transaction.findByIdAndUpdate(
      req.params.id,
      { status: value.decision, reviewNote: value.note, reviewedAt: new Date() },
      { new: true },
    );
    if (!tx) throw new HttpError(404, 'Transaction not found');

    res.json(tx);
  }),
);

export default router;
