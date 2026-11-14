// Transaction model entry point.
//
// Routes and services import from here and never need to care whether the data lives in MongoDB
// (via Mongoose) or in the process-global in-memory store.
//
//   STORAGE_MODE=memory           -> in-memory store (works on Vercel serverless, no DB needed)
//   STORAGE_MODE=mongo (default)  -> real Mongoose model backed by MongoDB
//
// On Vercel the deploy sets STORAGE_MODE=memory, so a demo URL works with zero database setup.

import mongoose from 'mongoose';
import { CATEGORIES, CHANNELS, RISK_LEVELS, STATUSES } from '../config/constants.js';
import { TransactionStore } from '../services/memoryStore.js';

const storageMode = (process.env.STORAGE_MODE || 'mongo').toLowerCase();

const reasonSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    label: { type: String, required: true },
    points: { type: Number, required: true },
    detail: { type: String, default: '' },
  },
  { _id: false },
);

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'INR' },
    merchant: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, required: true },
    channel: { type: String, enum: CHANNELS, default: 'pos' },
    city: { type: String, trim: true, maxlength: 60, default: '' },
    country: { type: String, default: 'IN', maxlength: 2 },
    timestamp: { type: Date, required: true },

    // Written by the fraud engine when the transaction is stored.
    riskScore: { type: Number, default: 0, min: 0, max: 100 },
    riskLevel: { type: String, enum: RISK_LEVELS, default: 'low' },
    mlAnomalyScore: { type: Number, default: 0, min: 0, max: 100 },
    reasons: { type: [reasonSchema], default: [] },
    status: { type: String, enum: STATUSES, default: 'cleared' },

    // Written by the AI explainer (LLM, or rules when no API key is configured).
    aiExplanation: { type: String, default: '' },
    explanationSource: { type: String, enum: ['llm', 'rules', ''], default: '' },

    // Written by the analyst during review.
    reviewNote: { type: String, default: '', maxlength: 500 },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
);

transactionSchema.index({ userId: 1, timestamp: -1 });
transactionSchema.index({ status: 1, riskScore: -1 });

const MongooseTransaction =
  mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);

export const isMemoryMode = storageMode === 'memory';

export default isMemoryMode ? TransactionStore : MongooseTransaction;
