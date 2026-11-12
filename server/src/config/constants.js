// Shared domain constants. The same lists drive validation, the fraud engine and the UI dropdowns.

export const CUSTOMERS = [
  { id: 'CUST-1001', name: 'Aarav Sharma', homeCity: 'Hyderabad', profile: 'Salaried professional' },
  { id: 'CUST-1002', name: 'Meera Iyer', homeCity: 'Chennai', profile: 'Small business owner' },
  { id: 'CUST-1003', name: 'Rohan Gupta', homeCity: 'Bengaluru', profile: 'Final-year student' },
];

export const CATEGORIES = [
  'groceries',
  'dining',
  'travel',
  'shopping',
  'utilities',
  'entertainment',
  'fuel',
  'healthcare',
  'transfer',
  'crypto',
  'gambling',
  'wire_transfer',
  'cash_advance',
  'other',
];

export const CHANNELS = ['pos', 'online', 'atm', 'upi', 'transfer'];
export const STATUSES = ['cleared', 'under_review', 'confirmed_fraud', 'legitimate'];
export const RISK_LEVELS = ['low', 'medium', 'high', 'critical'];
export const REVIEW_DECISIONS = ['legitimate', 'confirmed_fraud'];

// Categories that are inherently riskier, with the points they add to the score.
export const HIGH_RISK_CATEGORIES = {
  crypto: 25,
  gambling: 20,
  wire_transfer: 15,
  cash_advance: 15,
};

// A transaction with a score at or above this value is sent to a human review queue.
export const FLAG_THRESHOLD = 40;
