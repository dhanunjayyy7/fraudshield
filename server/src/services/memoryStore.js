// In-memory Transaction store, a drop-in replacement for the Mongoose model.
//
// Why this exists: Vercel serverless functions cannot run mongodb-memory-server (the mongod binary
// exceeds the 50MB function size and /tmp is per-invocation). This store lets FraudShield run on
// Vercel's free tier with no external database configuration, by keeping all records in a
// process-global singleton that survives warm invocations (~15 min idle).
//
// For a real production deployment, swap this out for the Mongoose model in models/Transaction.js
// by setting STORAGE_MODE=mongo and providing MONGODB_URI.

import { randomBytes } from 'node:crypto';
import { CATEGORIES, CHANNELS, RISK_LEVELS, STATUSES } from '../config/constants.js';

// Keep records on the global object so warm Vercel invocations share state.
const bucket = (globalThis.__fraudShieldStore ??= { items: [], seeded: false });

const newObjectId = () => randomBytes(12).toString('hex');

const now = () => new Date();

// Validate like a Mongoose schema would: enough to catch bad input, not every edge case.
function validate(input) {
  const errors = {};
  const d = { ...input };
  if (!d.userId) errors.userId = 'required';
  if (typeof d.amount !== 'number' || d.amount <= 0) errors.amount = 'must be positive';
  if (!d.merchant || typeof d.merchant !== 'string' || d.merchant.trim().length < 2) errors.merchant = 'required';
  if (!CATEGORIES.includes(d.category)) errors.category = 'invalid category';
  if (d.channel && !CHANNELS.includes(d.channel)) errors.channel = 'invalid channel';
  if (d.status && !STATUSES.includes(d.status)) errors.status = 'invalid status';
  if (d.riskLevel && !RISK_LEVELS.includes(d.riskLevel)) errors.riskLevel = 'invalid level';
  if (Object.keys(errors).length) {
    const err = new Error('Validation failed');
    err.name = 'ValidationError';
    err.errors = errors;
    throw err;
  }
  return d;
}

function cloneDoc(doc) {
  return JSON.parse(JSON.stringify(doc));
}

// Match a Mongo-style filter against a document: supports equality and $gte/$lt/$lte/$gt operators.
function matches(doc, filter) {
  if (!filter) return true;
  for (const [key, value] of Object.entries(filter)) {
    const docVal = doc[key];
    if (value === null || value === undefined) {
      if (docVal !== value) return false;
    } else if (typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      for (const [op, opVal] of Object.entries(value)) {
        const a = opVal instanceof Date && typeof docVal === 'string' ? new Date(docVal).getTime() : docVal instanceof Date ? docVal.getTime() : docVal;
        const b = opVal instanceof Date ? opVal.getTime() : opVal;
        if (op === '$gte' && !(a >= b)) return false;
        if (op === '$gt' && !(a > b)) return false;
        if (op === '$lte' && !(a <= b)) return false;
        if (op === '$lt' && !(a < b)) return false;
        if (op === '$ne' && a === b) return false;
      }
    } else {
      if (docVal instanceof Date && value instanceof Date) {
        if (docVal.getTime() !== value.getTime()) return false;
      } else if (docVal !== value) return false;
    }
  }
  return true;
}

// Chainable cursor so the routes can use `.sort().skip().limit().lean()` unchanged.
class Query {
  constructor(items) {
    this._items = items;
    this._sort = null;
    this._skip = 0;
    this._limit = Infinity;
  }
  sort(spec) {
    this._sort = spec;
    return this;
  }
  skip(n) {
    this._skip = n;
    return this;
  }
  limit(n) {
    this._limit = n;
    return this;
  }
  lean() {
    return this.exec();
  }
  exec() {
    let out = [...this._items];
    if (this._sort) {
      const [[key, dir]] = Object.entries(this._sort);
      out.sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        if (av === bv) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        const av2 = av instanceof Date ? av.getTime() : av;
        const bv2 = bv instanceof Date ? bv.getTime() : bv;
        return (av2 > bv2 ? 1 : -1) * (dir === -1 ? -1 : 1);
      });
    }
    out = out.slice(this._skip, this._skip + this._limit);
    return Promise.resolve(out.map(cloneDoc));
  }
  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }
}

// Mongoose-like static API. Only the methods the routes actually use are implemented.
export const TransactionStore = {
  _items: bucket.items,

  reset() {
    bucket.items.length = 0;
    bucket.seeded = false;
  },

  markSeeded() {
    bucket.seeded = true;
  },

  isSeeded() {
    return bucket.seeded;
  },

  find(filter = {}) {
    const filtered = bucket.items.filter((d) => matches(d, filter));
    return new Query(filtered);
  },

  async countDocuments(filter = {}) {
    return bucket.items.filter((d) => matches(d, filter)).length;
  },

  async estimatedDocumentCount() {
    return bucket.items.length;
  },

  async create(doc) {
    const normalized = validate({
      currency: 'INR',
      channel: 'pos',
      country: 'IN',
      city: '',
      riskScore: 0,
      riskLevel: 'low',
      mlAnomalyScore: 0,
      reasons: [],
      status: 'cleared',
      aiExplanation: '',
      explanationSource: '',
      ...doc,
    });
    const created = cloneDoc({
      ...normalized,
      _id: newObjectId(),
      createdAt: now(),
      updatedAt: now(),
      timestamp: normalized.timestamp ? new Date(normalized.timestamp) : now(),
    });
    // Expose a .save() hook so route code can mutate and persist in a single pattern.
    Object.defineProperty(created, 'save', {
      value: async function save() {
        const i = bucket.items.findIndex((d) => d._id === created._id);
        if (i >= 0) {
          bucket.items[i] = cloneDoc({ ...created, updatedAt: now() });
        }
        return created;
      },
      enumerable: false,
    });
    bucket.items.push(cloneDoc(created));
    return created;
  },

  async findByIdAndUpdate(id, patch, options = {}) {
    const i = bucket.items.findIndex((d) => d._id === id);
    if (i === -1) return null;
    const updated = cloneDoc({ ...bucket.items[i], ...patch, updatedAt: now() });
    bucket.items[i] = updated;
    return options.new === false ? cloneDoc(bucket.items[i]) : updated;
  },

  async deleteMany(filter = {}) {
    if (!filter || Object.keys(filter).length === 0) {
      bucket.items.length = 0;
      return { deletedCount: bucket.items.length };
    }
    const keep = bucket.items.filter((d) => !matches(d, filter));
    const removed = bucket.items.length - keep.length;
    bucket.items.length = 0;
    bucket.items.push(...keep);
    return { deletedCount: removed };
  },

  async insertMany(docs) {
    const inserted = [];
    for (const d of docs) {
      const created = {
        ...d,
        _id: d._id || newObjectId(),
        createdAt: now(),
        updatedAt: now(),
        timestamp: d.timestamp ? new Date(d.timestamp) : now(),
      };
      bucket.items.push(cloneDoc(created));
      inserted.push(created);
    }
    return inserted;
  },

  // Light aggregate shim: only supports the specific pipelines analytics.js used in the Mongoose
  // version. Kept so swapping back to Mongoose later touches only the import path.
  async aggregate(pipeline) {
    let rows = bucket.items.map(cloneDoc);
    for (const stage of pipeline) {
      if (stage.$match) rows = rows.filter((d) => matches(d, stage.$match));
      else if (stage.$sort) {
        const [[key, dir]] = Object.entries(stage.$sort);
        rows.sort((a, b) => ((a[key] > b[key] ? 1 : -1) * (dir === -1 ? -1 : 1)));
      } else if (stage.$limit) rows = rows.slice(0, stage.$limit);
      else if (stage.$unwind) {
        const field = stage.$unwind.replace(/^\$/, '');
        const next = [];
        for (const row of rows) {
          const arr = row[field];
          if (Array.isArray(arr)) for (const v of arr) next.push({ ...row, [field]: v });
        }
        rows = next;
      } else if (stage.$group) rows = groupStage(rows, stage.$group);
    }
    return rows;
  },
};

// Minimal $group implementation covering $sum (constant or $field), $cond, and $first/$dateToString.
function evalExpr(expr, row) {
  if (expr == null) return expr;
  if (typeof expr === 'number' || typeof expr === 'boolean') return expr;
  if (typeof expr === 'string') {
    if (expr.startsWith('$')) {
      const path = expr.slice(1).split('.');
      return path.reduce((acc, key) => (acc == null ? acc : acc[key]), row);
    }
    return expr;
  }
  if (Array.isArray(expr)) return expr.map((e) => evalExpr(e, row));
  if (typeof expr === 'object') {
    const [op, args] = Object.entries(expr)[0];
    if (op === '$cond') {
      const [cond, ifTrue, ifFalse] = args;
      return evalExpr(cond, row) ? evalExpr(ifTrue, row) : evalExpr(ifFalse, row);
    }
    if (op === '$gte') {
      const [a, b] = args.map((e) => evalExpr(e, row));
      return a >= b;
    }
    if (op === '$eq') {
      const [a, b] = args.map((e) => evalExpr(e, row));
      return a === b;
    }
    if (op === '$sum') return evalExpr(args, row);
    if (op === '$dateToString') {
      const date = evalExpr(args.date, row);
      if (!date) return null;
      const tz = args.timezone;
      return formatDate(date, tz);
    }
  }
  return expr;
}

function formatDate(date, tz) {
  const d = date instanceof Date ? date : new Date(date);
  // 'Asia/Kolkata' = UTC+05:30
  if (tz === 'Asia/Kolkata') {
    const shifted = new Date(d.getTime() + 330 * 60_000);
    return shifted.toISOString().slice(0, 10);
  }
  return d.toISOString().slice(0, 10);
}

function groupStage(rows, spec) {
  const buckets = new Map();
  for (const row of rows) {
    const keyExpr = spec._id;
    const key = evalExpr(keyExpr, row);
    const keyJson = JSON.stringify(key ?? null);
    if (!buckets.has(keyJson)) buckets.set(keyJson, { _id: key, _rows: [] });
    buckets.get(keyJson)._rows.push(row);
  }
  const out = [];
  for (const b of buckets.values()) {
    const entry = { _id: b._id };
    for (const [field, expr] of Object.entries(spec)) {
      if (field === '_id') continue;
      const [op, args] = Object.entries(expr)[0];
      if (op === '$sum') {
        entry[field] = b._rows.reduce((acc, row) => acc + (Number(evalExpr(args, row)) || 0), 0);
      } else if (op === '$first') {
        entry[field] = evalExpr(args, b._rows[0]);
      }
    }
    out.push(entry);
  }
  return out;
}
