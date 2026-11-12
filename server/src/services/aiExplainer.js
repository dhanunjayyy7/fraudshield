// AI layer. The fraud score is decided by the explainable rules in fraudEngine.js.
// The LLM is used for what it is good at: turning those signals into a clear analyst note,
// and writing a plain-English briefing for the dashboard.
//
// Dual-provider architecture:
// 1. If ANTHROPIC_API_KEY is present -> Anthropic Claude (model from ANTHROPIC_MODEL, default: claude-haiku-5-5).
// 2. Else if GEMINI_API_KEY is present -> Google Gemini (model from GEMINI_MODEL, default: gemini-2.5-flash).
// 3. Else -> High-accuracy deterministic template fallback.

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

const ACTION_BY_LEVEL = {
  low: 'No action needed. Frictionless settlement permitted.',
  medium: 'Monitor the account. Request biometric/SMS confirmation if unrecognized.',
  high: 'Hold the transaction and verify with the customer before settlement.',
  critical: 'Block the transaction and escalate to the fraud desk immediately.',
};

const SYSTEM_PROMPT = `You are an expert fraud analyst assistant in a bank's Security Operations Center (SOC).
You receive a transaction that the scoring engine flagged, with the exact machine signals that triggered it.
Write a short analyst note in 3 to 4 sentences of plain English:
1. State what looks anomalous and why, referencing only the signals provided.
2. Characterize the risk likelihood (low, moderate, or high) without hallucinating unmentioned facts.
3. Conclude with one clear, actionable directive for the analyst.
Do not use markdown headers or bullet points. Stay concise and professional.`;

const BRIEFING_PROMPT = `You are the chief risk intelligence copilot for a bank's fraud surveillance team.
Using only the provided JSON summary metrics, write exactly 3 short bullet points:
- Point 1 (Volume & Flags): Overall flag velocity and pending review backlog.
- Point 2 (Threat Vector): The dominant fraud signal observed across transactions.
- Point 3 (Action Directive): Immediate recommended focus for SOC triage analysts today.
Use plain text with "- " bullets. Do not invent numbers.`;

export function getAiConfig() {
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      enabled: true,
      provider: 'anthropic',
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return {
      enabled: true,
      provider: 'gemini',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }
  return {
    enabled: false,
    provider: 'rules',
    model: 'deterministic-rules',
  };
}

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY);
}

async function callClaude({ system, prompt, maxTokens }) {
  const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
  const res = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Anthropic API (${res.status}): ${errText || res.statusText}`);
  }

  const data = await res.json();
  return data.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

async function callGemini({ system, prompt, maxTokens }) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const apiKey = process.env.GEMINI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    system_instruction: {
      parts: [{ text: system }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature: 0.2,
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API (${res.status}): ${errText || res.statusText}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? text.trim() : '';
}

async function generateLlmText({ system, prompt, maxTokens }) {
  const config = getAiConfig();
  if (config.provider === 'anthropic') {
    const text = await callClaude({ system, prompt, maxTokens });
    return { text, provider: 'anthropic' };
  }
  if (config.provider === 'gemini') {
    const text = await callGemini({ system, prompt, maxTokens });
    return { text, provider: 'gemini' };
  }
  throw new Error('No AI provider credentials active');
}

/** Rules-based explanation used when no LLM is configured or if network fails. */
export function templateExplanation(tx, risk) {
  const signals = risk.reasons.slice(0, 3).map((r) => r.label.toLowerCase());
  const signalText = signals.length ? signals.join(', ') : 'no strong anomaly signals';
  const amount = `₹${Number(tx.amount).toLocaleString('en-IN')}`;
  return `${amount} at ${tx.merchant} scored ${risk.score}/100 (${risk.level} risk). Detected patterns: ${signalText}. Directive: ${ACTION_BY_LEVEL[risk.level]}`;
}

/**
 * Writes the analyst note for one flagged transaction.
 * @returns {Promise<{ text: string, source: 'llm' | 'rules', provider?: string }>}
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
    const { text, provider } = await generateLlmText({ system: SYSTEM_PROMPT, prompt, maxTokens: 300 });
    return text ? { text, source: 'llm', provider } : fallback;
  } catch (err) {
    console.warn(`[AI Engine] ${err.message}. Falling back to deterministic rules.`);
    return fallback;
  }
}

/** Writes the dashboard briefing from aggregated metrics. */
export async function generateBriefing(summary) {
  const t = summary.totals;
  const topSignal = summary.topSignals[0];
  const fallbackLines = [
    `- Flag Velocity: ${t.flagged} of ${t.transactions} transactions flagged (${t.transactions ? Math.round((t.flagged / t.transactions) * 100) : 0}% rate). ${t.pendingReview} item(s) pending human analyst triage.`,
    topSignal
      ? `- Primary Threat: Dominant anomaly pattern is "${topSignal.label}", triggered ${topSignal.count} time(s).`
      : '- Primary Threat: Baseline spending undisturbed. No dominant threat vector detected.',
    t.pendingReview > 0
      ? '- SOC Action: Priority dispatch for critical risk alerts before settlement window expires.'
      : '- SOC Action: Review backlog cleared. Continuous background scoring active.',
  ];
  const fallback = { text: fallbackLines.join('\n'), source: 'rules' };
  if (!aiEnabled()) return fallback;

  try {
    const { text, provider } = await generateLlmText({
      system: BRIEFING_PROMPT,
      prompt: JSON.stringify(summary, null, 2),
      maxTokens: 250,
    });
    return text ? { text, source: 'llm', provider } : fallback;
  } catch (err) {
    console.warn(`[AI Engine] Briefing fallback: ${err.message}`);
    return fallback;
  }
}
