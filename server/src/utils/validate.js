import { CATEGORIES, CHANNELS, CUSTOMERS, REVIEW_DECISIONS } from '../config/constants.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const CUSTOMER_IDS = new Set(CUSTOMERS.map((c) => c.id));
const MAX_AMOUNT = 10_000_000;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

export function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Returns a valid customer id, null when absent, or throws 400 when it is unknown. */
export function parseUserId(value) {
  if (value === undefined || value === '') return null;
  if (!CUSTOMER_IDS.has(value)) throw new HttpError(400, 'Unknown customer id');
  return value;
}

export function validateTransaction(body = {}) {
  const errors = {};
  const value = {};

  if (CUSTOMER_IDS.has(body.userId)) value.userId = body.userId;
  else errors.userId = 'Choose a valid customer';

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    errors.amount = `Amount must be between 0.01 and ${MAX_AMOUNT.toLocaleString('en-IN')}`;
  } else {
    value.amount = Math.round(amount * 100) / 100;
  }

  const merchant = text(body.merchant);
  if (merchant.length < 2 || merchant.length > 80) errors.merchant = 'Merchant must be 2 to 80 characters';
  else value.merchant = merchant;

  if (CATEGORIES.includes(body.category)) value.category = body.category;
  else errors.category = 'Choose a valid category';

  const channel = body.channel || 'pos';
  if (CHANNELS.includes(channel)) value.channel = channel;
  else errors.channel = 'Choose a valid channel';

  const city = text(body.city);
  if (city.length > 60) errors.city = 'City must be 60 characters or fewer';
  else value.city = city;

  const country = (text(body.country) || 'IN').toUpperCase();
  if (/^[A-Z]{2}$/.test(country)) value.country = country;
  else errors.country = 'Use a two-letter country code such as IN';

  if (body.timestamp) {
    const when = new Date(body.timestamp);
    if (Number.isNaN(when.getTime())) errors.timestamp = 'Invalid date';
    else if (when.getTime() > Date.now() + 5 * 60_000) errors.timestamp = 'Timestamp cannot be in the future';
    else value.timestamp = when;
  }

  return { value, errors: Object.keys(errors).length ? errors : null };
}

export function validateReview(body = {}) {
  const errors = {};
  const value = {};

  if (REVIEW_DECISIONS.includes(body.decision)) value.decision = body.decision;
  else errors.decision = 'Decision must be "legitimate" or "confirmed_fraud"';

  const note = text(body.note);
  if (note.length > 500) errors.note = 'Note must be 500 characters or fewer';
  else value.note = note;

  return { value, errors: Object.keys(errors).length ? errors : null };
}
