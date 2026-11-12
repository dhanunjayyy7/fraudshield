export const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount ?? 0);

export const formatCompactINR = (amount) => {
  const n = Number(amount) || 0;
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return formatINR(n);
};

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

export const formatDay = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
};

export const LEVEL_LABEL = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };

export const STATUS_LABEL = {
  cleared: 'Cleared',
  under_review: 'Under review',
  confirmed_fraud: 'Confirmed fraud',
  legitimate: 'Legitimate',
};

export const CATEGORY_LABEL = (c) => c.replace(/_/g, ' ').replace(/^\w/, (s) => s.toUpperCase());
