# FraudShield: AI-Powered Fraud Detection System

**Course:** AI for Finance (CIA-2)  
**Project:** Option 3 — AI-Powered Fraud Detection System  
**Student:** Dhanunjay (`2102508679`)  
**Live Demo:** [https://fraudshield-umber.vercel.app](https://fraudshield-umber.vercel.app)

---

## 1. Overview

**FraudShield** is an end-to-end financial surveillance and fraud monitoring platform built for digital banking, UPI, and card payments. It evaluates transactions in real time against each customer's personal rolling 90-day spending baseline, flags suspicious activities using an explainable multi-signal engine, synthesizes natural-language incident briefings with an AI copilot (Claude / Gemini), and captures human analyst decisions in a closed feedback loop.

---

## 2. Key Features

- **Hero Threat Telemetry & Dashboard:** 14-day transaction volume vs. flagged trend chart, key operational metrics (Total Scored, Flagged Incidents, Flag Rate, Average Risk Score), and an executive threat briefing synthesized by AI.
- **Unified Multi-Customer Feed:** Real-time transaction stream across all customer accounts with customer avatars, search, and quick severity filters (`Flagged ≥40`, `Critical ≥75`, `High 50–74`, `Medium 25–49`, `Cleared <25`).
- **Customer 90-Day Baseline Profile:** Click any customer's name to open their behavioral baseline drawer—revealing average transaction size, max ticket, habitual hours, frequent cities, and monthly velocity.
- **8 Explainable Heuristic Signals:** Every point in the 0–100 risk score maps directly to an auditable signal code (e.g., Z-score amount outlier, velocity spikes, duplicate charges, impossible geo-travel, midnight crypto purchases).
- **Interactive Live Simulator:** Test ad-hoc transaction payloads against customer baselines in real time, with preset fraud scenarios (3 AM Crypto, Impossible Dubai Travel, Round Wire Transfer, Everyday Grocery) and side-by-side ML anomaly scoring.
- **Analyst Triage & Feedback Loop:** Slide-out inspection drawer with pre-filled resolution notes to mark transactions as *Legitimate* or *Confirmed Fraud*, directly computing live detection precision.
- **Dual AI Copilot with Resilient Fallback:** Supports Anthropic Claude (`claude-haiku-5-5`) and Google Gemini (`gemini-2.5-flash`), with a deterministic rule-based template engine fallback when no API keys are provided.
- **Adaptive Dark / Light Themes:** Modern dark fintech theme by default with seamless high-contrast light mode toggle.

---

## 3. Architecture & AI Methodology

```
┌────────────────────────────────────────────────────────┐
│                   React 18.3 UI                        │
│     (Vite · Lucide Icons · Dark/Light Responsive UI)   │
└───────────────────────────┬────────────────────────────┘
                            │ REST (/api)
┌───────────────────────────▼────────────────────────────┐
│                  Express Backend API                   │
│  ┌──────────────────────────────────────────────────┐  │
│  │ 1. Statistical Baseline: Rolling 90-Day Z-Score  │  │
│  ├──────────────────────────────────────────────────┤  │
│  │ 2. Deterministic Heuristic Engine (8 Signals)    │  │
│  ├──────────────────────────────────────────────────┤  │
│  │ 3. ML Anomaly Index (Display-Only Baseline Dev.) │  │
│  ├──────────────────────────────────────────────────┤  │
│  │ 4. AI Copilot: Claude / Gemini / Rule Fallback   │  │
│  └──────────────────────────────────────────────────┘  │
└───────────────────────────┬────────────────────────────┘
                            │ Mongoose ODM
┌───────────────────────────▼────────────────────────────┐
│      MongoDB (Atlas in Prod / In-Memory in Dev)        │
└────────────────────────────────────────────────────────┘
```

### Decoupling Scoring Authority from Generative AI
Under financial compliance regulations (e.g., RBI, Basel, GDPR), financial institutions must provide clear, deterministic reasons for declining or holding transactions. Generative LLMs cannot provide mathematical guarantees and are susceptible to hallucinations. 

**FraudShield's AI design strictly separates scoring from explanation:**
1. **Decision Authority:** 100% deterministic. Computed via rolling statistical Z-scores and 8 explainable heuristic rules (`fraudEngine.js`).
2. **ML Anomaly Index:** An independent parallel multivariate metric assessing outlier density (`mlAnomaly.js`). Displayed side-by-side in the simulator for comparative analysis without altering official scores.
3. **Cognitive Copilot:** Large Language Models (`claude-haiku-5-5` or `gemini-2.5-flash`) translate structured numerical telemetry into readable analyst notes and executive briefings (`aiExplainer.js`). The LLM never decides whether a transaction is fraudulent.
4. **Resilient Fallback:** If API keys are missing or remote endpoints time out, a deterministic template engine automatically produces clean briefings, ensuring zero service interruptions.

---

## 4. Tech Stack & Folder Structure

- **Frontend:** React 18.3, Vite 5.4, Lucide React icons, CSS variables.
- **Backend:** Node.js (v18.18+ / v24 ES Modules), Express 4.21, Mongoose 8.9.
- **Database:** MongoDB with automated `mongodb-memory-server` fallback for zero-setup local dev.
- **Testing:** Node.js native test runner (`node --test`), 10 pure unit tests.

```
AI FOR FINANCE/
├── client/                     # Vite React Frontend
│   ├── src/
│   │   ├── components/         # Common UI components (Navbar, Drawer, Modal, RiskBar)
│   │   ├── pages/              # Dashboard, Transactions, Simulator
│   │   ├── api.js              # Centralized API client (supports relative /api URLs)
│   │   └── styles.css          # Design system tokens and styles
│   ├── package.json
│   └── vite.config.js
├── server/                     # Express Backend
│   ├── src/
│   │   ├── config/             # DB connection, constants, risk thresholds
│   │   ├── models/             # Transaction Mongoose model
│   │   ├── services/           # fraudEngine.js, mlAnomaly.js, aiExplainer.js
│   │   ├── routes/             # transactions, analytics, customers, seed, health
│   │   ├── seed/               # Deterministic 90-day demo generator
│   │   └── index.js            # Express application entrypoint
│   ├── tests/                  # Pure unit test suite (10 tests)
│   ├── .env.example
│   └── package.json
├── PROJECT_REPORT.md           # Formal academic submission report
├── DEMO_SCRIPT.md              # 90-second click-by-click presentation script
├── vercel.json                 # Vercel unified full-stack deployment config
└── README.md
```

---

## 5. Environment Variables

| Variable | Location | Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `server/.env` | `5000` | Local backend listening port |
| `MONGODB_URI` | `server/.env` | *(empty = in-memory fallback)* | Connection string for MongoDB (required in production) |
| `ANTHROPIC_API_KEY` | `server/.env` | `sk-ant-...` | Optional API key for Anthropic Claude |
| `ANTHROPIC_MODEL` | `server/.env` | `claude-haiku-5-5` | Anthropic model identifier |
| `GEMINI_API_KEY` | `server/.env` | `AIzaSy...` | Optional API key for Google Gemini |
| `GEMINI_MODEL` | `server/.env` | `gemini-2.5-flash` | Gemini model identifier |
| `ADMIN_KEY` | `server/.env` | `fs_admin_secret_key` | Secret key protecting `/api/seed` in production |
| `NODE_ENV` | `server/.env` | `development` | Set to `production` in deployment |
| `VITE_API_URL` | `client/.env` | *(empty in prod for relative `/api`)* | Base URL for API requests in dev |
| `VITE_DEMO_MODE` | `client/.env` | `false` | When `true`, displays "Reset Demo" button in UI |

---

## 6. How to Run Locally

### Prerequisites
- Node.js 18.18 or newer (v20+ recommended).
- Internet connection on first run to download the ephemeral in-memory MongoDB binary.

### 1. Backend Setup & Tests
```bash
cd server
npm install
npm test              # Run 10 engine unit tests
npm run dev           # Starts API server on http://localhost:5000
```
*Note: If no local MongoDB is running, the server automatically starts an in-memory database and populates 347 realistic transactions across 3 customer archetypes.*

### 2. Frontend Setup
In a second terminal:
```bash
cd client
npm install
npm run dev           # Starts Vite dev server on http://localhost:5173
```
Open **`http://localhost:5173`** in your browser.

---

## 7. How to Deploy to Vercel (Unified Single Project)

The project includes a unified [`vercel.json`](file:///vercel.json) that compiles the Vite frontend into static assets and exposes the Express backend as a serverless function under `/api/*`.

### Step-by-Step Vercel Deployment:
1. Ensure your MongoDB Atlas cluster is set up and obtain your `MONGODB_URI`.
2. Seed your MongoDB Atlas cluster once using the seed utility:
   ```bash
   cd server
   MONGODB_URI="your_atlas_connection_string" npm run seed
   ```
3. Deploy using the Vercel CLI:
   ```bash
   vercel login
   vercel --prod
   ```
4. Configure Environment Variables in the Vercel Project Settings:
   - `MONGODB_URI`: Your MongoDB Atlas URI
   - `NODE_ENV`: `production`
   - `ADMIN_KEY`: Strong random secret key
   - `ANTHROPIC_API_KEY` (or `GEMINI_API_KEY`): Optional LLM keys
5. The deployed application serves the full UI and routes all backend requests to `/api/*` seamlessly.

---

## 8. API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, database connection status, and active AI model/provider |
| `GET` | `/api/customers` | Returns all 3 customer archetypes and their profile metadata |
| `GET` | `/api/transactions` | Filterable transaction feed (`userId`, `level`, `flagged`, `status`, `search`, `page`, `limit`) |
| `POST` | `/api/transactions` | Scores an ad-hoc transaction against historical baseline and stores it |
| `PATCH` | `/api/transactions/:id/review` | Updates analyst review status (`legitimate` / `confirmed_fraud`) and note |
| `GET` | `/api/analytics/summary` | Aggregated threat metrics, volume breakdown, and risk distribution |
| `GET` | `/api/analytics/briefing` | Synthesizes an executive risk briefing using active AI provider |
| `POST` | `/api/seed` | Resets and re-seeds demo data (protected by `ADMIN_KEY` in production) |

---

## 9. Academic Project Submission Details

- **Student:** Dhanunjay  
- **USN:** 2102508679  
- **Course:** AI for Finance, Semester 3, CIA-2  
- **Documentation:** See [`PROJECT_REPORT.md`](file:///PROJECT_REPORT.md) for full empirical evaluation and [`DEMO_SCRIPT.md`](file:///DEMO_SCRIPT.md) for the live presentation walkthrough.
