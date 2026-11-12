# FraudShield: AI-Assisted Fraud Detection

An end-to-end fraud monitoring app for bank transactions. It scores every transaction against the
customer's own 90-day history, explains each flag in plain language, and tracks analyst decisions to
measure how accurate the flags are.

This is **Project 3** from the AI for Finance CIA-2 brief: *AI-Powered Fraud Detection System*.

## Features

| Area | What it does |
| --- | --- |
| Scoring engine | Eight explainable signals (amount outlier, velocity, duplicate charge, impossible travel, high-risk category, unusual hour, first-time merchant, round-figure transfer). Each signal adds points, and the total gives a 0 to 100 score. |
| AI analyst notes | For flagged transactions, an LLM (Claude) writes a short analyst note from the signals. If no API key is set, a rule-based note is used instead, so the app always runs. |
| AI risk briefing | A daily-style briefing for the fraud team, written by the LLM from aggregated metrics, with a rule-based fallback. |
| Review queue | Analysts mark flags as *legitimate* or *confirmed fraud* with an optional note. These decisions drive the precision metric. |
| Dashboard | Totals, flag rate, review queue, risk distribution, 14-day trend, most common signals, and amount at risk. |
| Simulator | Score a custom transaction, or load a preset scenario (normal purchase, 3 AM crypto, card abroad, round-figure wire). |
| Demo data | One click loads about 350 realistic transactions for three customers, scored by the same engine. |

## Architecture

```
React (Vite) UI  ──/api──▶  Express REST API  ──▶  MongoDB (Mongoose)
                               │
                               ├── fraudEngine.js   deterministic, explainable scoring (pure, unit-tested)
                               └── aiExplainer.js   LLM notes and briefing, with rule-based fallback
```

Key design decision: **the score is decided by rules, not by the LLM.** A bank has to justify every
decline or hold to an auditor, so each point in the score maps to a named signal. The LLM only turns
those signals into readable prose. It never decides whether a transaction is fraud.

## Project layout

```
AI FOR FINANCE/
├── server/
│   ├── src/
│   │   ├── config/        constants (categories, thresholds), DB connection
│   │   ├── models/        Transaction schema
│   │   ├── services/      fraudEngine.js, aiExplainer.js
│   │   ├── routes/        transactions, analytics, customers, seed
│   │   ├── middleware/    async wrapper, error handler
│   │   ├── utils/         validation
│   │   └── seed/          demo data generator and runner
│   └── tests/             fraud engine unit tests
├── client/
│   └── src/
│       ├── pages/         Dashboard, Transactions, Simulator
│       ├── components/    badges, stat cards, score ring
│       └── api.js         API client
├── README.md
└── PROJECT_REPORT.md
```

## Running it locally

You need **Node.js 18.18 or newer**. You do **not** need to install MongoDB: if no database is
reachable, the server automatically starts an in-memory MongoDB and loads the demo data, so the app runs
with zero setup. (The first run downloads a small MongoDB binary, so it needs internet once.)

**1. Start the API** (in one terminal)

```bash
cd server
npm install
npm test                    # 10 unit tests for the fraud engine
npm run dev                 # API on http://localhost:5000
```

On startup it prints the database mode. With no MongoDB installed you will see
`database: in-memory demo` and it seeds itself automatically.

**2. Start the UI** (in a second terminal)

```bash
cd client
npm install
npm run dev                 # UI on http://localhost:5173
```

Open http://localhost:5173.

### Using a real database instead (optional)

Copy `.env.example` to `.env` in `server/` and set `MONGODB_URI` to a local MongoDB or a free MongoDB
Atlas cluster. Reload demo data any time with the **Load demo data** button, or `npm run seed`.
The in-memory database resets every time the server restarts; a real database keeps your data.

### Enabling the LLM features

1. Create an API key at https://console.anthropic.com.
2. Put it in `server/.env` as `ANTHROPIC_API_KEY=...`. Never commit this file. `.gitignore` already excludes it.
3. Restart the API. The sidebar shows **LLM explanations on** when it is active.

If the API call fails or times out, the app quietly falls back to rule-based notes and logs a warning.

## API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Status and whether the LLM is enabled |
| GET | `/api/customers` | Demo customers |
| POST | `/api/transactions` | Score, store, and (if flagged) explain a transaction |
| GET | `/api/transactions?userId&level&status&page&limit` | Filtered, paginated feed |
| PATCH | `/api/transactions/:id/review` | Record an analyst decision |
| GET | `/api/analytics/summary?userId` | Aggregated metrics for the dashboard |
| GET | `/api/analytics/briefing?userId` | AI (or rule-based) risk briefing |
| POST | `/api/seed` | Reload demo data (requires `ALLOW_SEED=true`) |

Validation errors return `400` with a per-field `details` object. Unknown routes return `404`.

## Limitations and next steps

- **No authentication.** The app assumes an internal analyst tool. Production use needs login with role-based access.
- **Rules are hand-tuned.** A real system would learn the thresholds from labelled data, for example with an isolation forest or gradient boosting, and keep the rules as explainable guardrails.
- **Demo data is synthetic.** It was generated with a seeded random generator, and it is anchored to today's date so the dashboard always looks current.
- **Precision only.** Recall needs fraud that was never flagged to be found later, which requires chargeback data.
