// AI layer. The fraud score is decided by the explainable rules in fraudEngine.js.
// The LLM is used for what it is good at: turning those signals into a clear analyst note,
// and writing a plain-English briefing for the dashboard.
//
// If ANTHROPIC_API_KEY is missing, or the API call fails, the app falls back to a rules-based
// explanation, so the project always runs.

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';

const ACTION_BY_LEVEL = {
  low: 'No action needed.',
  medium: 'Monitor the account. Ask the customer to confirm if they do not recognise it.',
  high: 'Hold the transaction and verify with the customer before it settles.',
  critical: 'Block the transaction and escalate to the fraud desk immediately.',
};

const SYSTEM_PROMPT = `You are a fraud analyst assistant at a bank.
You receive a transaction that the rules engine flagged, with the exact signals that triggered it.
Write a short analyst note in 3 to 4 sentences of plain English:
1. Say what looks unusual and why, using only the signals provided.
2. Say how likely it is to be fraud (low, moderate, or high), without inventing facts.
3. End with one recommended action.
Do not use headings, bullet points, or markdown. Do not invent data that is not in the input.`;

const BRIEFING_PROMPT = `You are writing the daily risk briefing for a bank's fraud team.
Using only the JSON metrics you are given, write exactly 3 short bullet points:
- one on the overall flag rate and pending queue,
- one on the most common fraud signal,
- one concrete recommendation.
Use plain text with "- " bullets. Do not invent numbers.`;

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

async function callClaude({ system, prompt, maxTokens }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': API_VERSION,
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API responded with ${res.status}`);
  }
  const data = await res.json();
  return data.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

/** Rules-based explanation used when the LLM is not available. */
export function templateExplanation(tx, risk) {
  const signals = risk.reasons.slice(0, 3).map((r) => r.label.toLowerCase());
  const signalText = signals.length ? signals.join(', ') : 'no strong signals';
  const amount = `₹${Number(tx.amount).toLocaleString('en-IN')}`;
  return `${amount} at ${tx.merchant} scored ${risk.score}/100 (${risk.level} risk). Main signals: ${signalText}. Recommended action: ${ACTION_BY_LEVEL[risk.level]}`;
}

/**
 * Writes the analyst note for one flagged transaction.
 * @returns {Promise<{ text: string, source: 'llm' | 'rules' }>}
 */
export async function explainTransaction(tx, risk) {
  const fallback = { text: templateExplanation(tx, risk), source: 'rules' };
  if (!aiEnabled()) return fallback;

  const prompt = JSON.stringify(
    {
      transaction: {
        amount: tx.amount,
        currency: tx.currency,
        merchant: tx.merchant,
        category: tx.category,
        channel: tx.channel,
        city: tx.city,
        country: tx.country,
        timestamp: tx.timestamp,
      },
      riskScore: risk.score,
      riskLevel: risk.level,
      signals: risk.reasons.map(({ label, points, detail }) => ({ label, points, detail })),
    },
    null,
    2,
  );

  try {
    const text = await callClaude({ system: SYSTEM_PROMPT, prompt, maxTokens: 300 });
    return text ? { text, source: 'llm' } : fallback;
  } catch (err) {
    console.warn('[ai] explanation fell back to rules:', err.message);
    return fallback;
  }
}

/** Writes the dashboard briefing from aggregated metrics. */
export async function generateBriefing(summary) {
  const t = summary.totals;
  const topSignal = summary.topSignals[0];
  const fallbackLines = [
    `- ${t.flagged} of ${t.transactions} transactions were flagged (${t.transactions ? Math.round((t.flagged / t.transactions) * 100) : 0}%). ${t.pendingReview} ${t.pendingReview === 1 ? 'is' : 'are'} waiting for review.`,
    topSignal
      ? `- The most common signal is "${topSignal.label}", seen ${topSignal.count} times.`
      : '- No fraud signals have been recorded yet.',
    t.pendingReview > 0
      ? '- Clear the review queue first, starting with critical and high-risk items.'
      : '- The review queue is clear. Keep monitoring new transactions.',
  ];
  const fallback = { text: fallbackLines.join('\n'), source: 'rules' };
  if (!aiEnabled()) return fallback;

  try {
    const text = await callClaude({
      system: BRIEFING_PROMPT,
      prompt: JSON.stringify(summary, null, 2),
      maxTokens: 250,
    });
    return text ? { text, source: 'llm' } : fallback;
  } catch (err) {
    console.warn('[ai] briefing fell back to rules:', err.message);
    return fallback;
  }
}
