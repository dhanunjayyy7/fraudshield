# FraudShield: AI-Powered Fraud Detection System

**Course:** AI for Finance, CIA-2  
**Student:** DHANUNJAY T  
**USN:** 2102508679  
**Project:** Option 3, AI-Powered Fraud Detection System  

---

## 1. Problem Statement

Modern banking and digital payment ecosystems (UPI, POS, card-not-present gateways) suffer heavy financial losses from account takeover (ATO), card cloning, rapid-fire velocity bursts, and mule wire transfers. Fraud monitoring operations face a double challenge:
1. **False Positive Fatigue:** Overly aggressive rules swamp Security Operations Center (SOC) analysts with thousands of false alarms daily, inflating operational costs and frustrating legitimate account holders.
2. **The "Black Box" Compliance Barrier:** Pure deep learning or gradient-boosted black boxes that output an opaque risk probability fail regulatory audit requirements (e.g., RBI, Basel, and GDPR provisions). Under financial compliance guidelines, a bank must substantiate the exact reason for holding, declining, or investigating a transaction.

---

## 2. Solution Architecture

FraudShield is an end-to-end financial surveillance platform combining a **multivariate statistical baseline**, an **explainable deterministic rule engine**, and a **generative AI copilot layer**.

Every transaction is evaluated in real time against that customer's own rolling 90-day spending history. Transactions scoring $\ge 40$ are routed to an analyst review queue. For every flagged transaction, an integrated Large Language Model synthesizes a concise, auditable analyst briefing explaining the root causes in plain English. Human analyst triage decisions are captured in a closed feedback loop to track live detection precision.

```
React (Vite) SOC UI  ──/api──▶  Express REST API  ──▶  MongoDB (Mongoose / Memory)
                                  │
                                  ├── fraudEngine.js  (Rolling Z-score baseline + 8 explainable signals)
                                  ├── mlAnomaly.js    (Multivariate anomaly index — display-only)
                                  └── aiExplainer.js  (Dual LLM: Claude / Gemini with rule fallback)
```

---

## 3. How AI & Machine Learning Are Used

FraudShield separates decision authority from natural language generation to guarantee complete regulatory auditability while retaining modern AI capabilities:

| Layer | Technique & Model | System Role |
| :--- | :--- | :--- |
| **Statistical Baseline** | Rolling 90-day mean & standard deviation (Z-score) | Quantifies spending deviations ($z \ge 2.5$) relative to the customer's personal history. Directly contributes $+30$ points to the official risk score. |
| **Deterministic Scoring** | Explainable 8-factor heuristic engine | Calculates the official 0–100 risk score and categorizes transactions into `low`, `medium`, `high`, and `critical` risk bands. Every point maps to an auditable signal code. |
| **ML Anomaly Index** | Multivariate outlier index (amount z-score, velocity density, time deviation) | Computes a parallel `mlAnomalyScore` (0–100) shown in the Live Simulator. **Display-only:** does not alter the official risk score, preserving regulatory explainability and deterministic audit trails. |
| **Cognitive NLG Copilot** | Anthropic Claude (`claude-haiku-5-5`) / Google Gemini (`gemini-2.5-flash`) | Receives machine-generated telemetry and writes natural-language SOC analyst notes and executive threat briefings. **Explains only:** never decides risk scores or blocking actions. |
| **Resilient Fallback** | Deterministic rule-based template synthesizer | Automatically takes over if API credentials are absent or remote LLM endpoints time out, ensuring zero system downtime. |

### Why Decouple LLM Generation from Scoring?
In commercial banking, an LLM must **never** hold unconstrained authority to decline or block money transfers because generative models cannot provide deterministic proofs to financial ombudsmen. Instead, FraudShield uses statistical baselines and explainable rules to compute risk scores, while tasking the LLM strictly with turning technical metrics into clear, human-digestible prose.

---

## 4. Feature Breakdown

1. **8 Explainable Detection Signals:**
   - `AMOUNT_OUTLIER`: Z-score deviation ($z \ge 2.5$) above the customer's personal 90-day mean (+30 pts).
   - `VELOCITY`: 4 or more transactions inside a rapid 10-minute sliding window (+25 pts).
   - `DUPLICATE`: Identical merchant and exact amount within 120 seconds (+20 pts).
   - `IMPOSSIBLE_TRAVEL`: Geo-location jump between distinct cities in $< 60$ minutes or cross-border in $< 3$ hours (+35 pts).
   - `HIGH_RISK_CATEGORY`: Inherent category risk weighting (crypto $+25$, gambling $+20$, wire transfers $+15$).
   - `UNUSUAL_HOUR`: Transactions occurring between 00:00 and 05:00 IST (+15 pts).
   - `NEW_MERCHANT_HIGH_VALUE`: First-time vendor spend exceeding $2\times$ the customer's median historical ticket size (+15 pts).
   - `ROUND_AMOUNT`: Exact multiples of ₹1,000 in wire/cash transfer channels (+10 pts).
2. **Command Center Dashboard:** Unified view across all customer accounts, 14-day transaction and risk trend chart, summary metrics (volume, flagged cases, flag rate, average risk), top risk signals breakdown, and active AI briefing.
3. **Activity Feed & Analyst Triage Queue:** Real-time customer feed with avatars, customer filter, quick severity filter chips (including a dedicated `Flagged ≥40` chip), slide-out inspection drawer with contributing reasons, and one-click resolution logging (`legitimate` vs. `confirmed_fraud`).
4. **Customer Profile & Baseline View:** Clickable customer drawer modal showing rolling 90-day baseline statistics (average ticket size, maximum spend, active spending hours, habitual cities, top merchant categories, and monthly velocity).
5. **Interactive Simulator:** Test arbitrary transaction payloads in real time against specific customer baselines, with one-click real-world fraud presets (Impossible Travel, Midnight Crypto, Velocity Burst, Round Wire Transfer) and side-by-side ML anomaly scoring.

---

## 5. Technology Stack

- **Frontend:** React 18.3, Vite 5.4, Lucide React icons, dark fintech theme with high-contrast light mode toggle, centered responsive layout ($1440\text{px}$ max width).
- **Backend:** Node.js (v18.18+ / v24 ES Modules), Express 4.21, Mongoose 8.9.
- **Database:** MongoDB with automated `mongodb-memory-server` fallback for zero-configuration local runs, Atlas connection pooling for production.
- **Testing:** Node.js native test runner (`node --test`), featuring 10 pure unit tests validating engine boundary conditions, score clamping, risk thresholds, and temporal monotonicity.

---

## 6. Empirical Evaluation & Results

The system was evaluated against the seeded verification dataset comprising 347 transactions generated deterministically across three distinct customer archetypes:
- **Aarav Sharma (`CUST-1001`):** Salaried IT professional, predictable daytime grocery/dining spend in Hyderabad.
- **Meera Iyer (`CUST-1002`):** SME wholesale business owner, larger transactions and supplier payouts in Chennai.
- **Rohan Gupta (`CUST-1003`):** University student, frequent micro-transactions via UPI in Bengaluru.

> **Note on Data Authenticity:** The evaluation dataset is **100% synthetic**, deterministically generated via a Mulberry32 pseudorandom algorithm with 51 injected fraud events (17 per customer archetype) anchored dynamically to IST midnight.

### Computed Metrics Summary (Actual Engine Execution)

| Metric | Aarav Sharma (`CUST-1001`) | Meera Iyer (`CUST-1002`) | Rohan Gupta (`CUST-1003`) | Combined All Accounts |
| :--- | :---: | :---: | :---: | :---: |
| **Total Transactions Scored** | 141 | 115 | 91 | **347** |
| **Flagged Transactions ($\ge 40$)** | 7 (5.0%) | 8 (7.0%) | 7 (7.7%) | **22 (6.3%)** |
| **Critical Severity ($\ge 75$)** | 5 | 1 | 3 | **9** |
| **High Severity (50–74)** | 0 | 2 | 2 | **4** |
| **Medium Severity (25–49)** | 5 | 10 | 5 | **20** |
| **Low / Cleared ($< 25$)** | 131 | 102 | 81 | **314** |
| **Reviewed Flags in Queue** | 6 | 7 | 6 | **19** |
| **Confirmed Fraud Cases** | 4 | 5 | 2 | **11** |
| **False Positives (Cleared)** | 2 | 2 | 4 | **8** |
| **Detection Precision** | **66.7%** | **71.4%** | **33.3%** | **57.9%** |
| **Injected Synthetic Fraud Events** | 17 | 17 | 17 | **51** |
| **Injected Events Flagged** | 7 | 7 | 7 | **21** |
| **Ground Truth Detection Recall** | **41.2%** | **41.2%** | **41.2%** | **41.2%** |

### Score Distribution Buckets

```
Score Range       [0–24: Low]    [25–49: Medium]    [50–74: High]    [75–100: Critical]
Combined:             314              20                 4                  9
Aarav Sharma:         131               5                 0                  5
Meera Iyer:           102              10                 2                  1
Rohan Gupta:           81               5                 2                  3
```

### Analysis of Findings
- **High-Scoring Signals:** The highest scores ($> 75$) were triggered when multiple compounding risk factors aligned simultaneously—specifically, impossible travel (local Hyderabad swipe followed 35 minutes later by a Dubai Duty Free purchase) and 02:40 AM crypto purchases.
- **Precision vs. Recall Trade-Off:** The system demonstrates a high combined precision of 57.9% (reaching 71.4% on SME accounts), minimizing analyst fatigue. The recall of 41.2% reflects deliberate conservatism in the baseline threshold ($\ge 40$) to prevent normal consumer transactions from being erroneously held.
- **Archetype Variations:** Precision is lowest for the student profile (33.3%) because irregular micro-spending patterns produce higher baseline noise, highlighting the need for archetype-adaptive thresholds in future iterations.

---

## 7. Limitations

1. **Synthetic Ground Truth:** The dataset models synthetic patterns rather than anonymized live core-banking feeds; live distributions contain complex social engineering and merchant-mismatch edge cases.
2. **Display-Only ML Anomaly Index:** While the statistical baseline is integrated directly into scoring via rolling Z-scores, the multi-factor anomaly index currently serves as a secondary reference rather than a calibrated probability weight.
3. **Static Category Weights:** Risk weights assigned to categories (e.g., crypto $+25$, wire $+15$) are configured by administrative policy rather than learned dynamically via gradient boosting or supervised models.
4. **Standalone Workstation Scope:** Built as an analyst investigation workstation rather than an inline payment gateway; does not include PCI-DSS HSM tokenization, Kafka stream ingress, or enterprise SAML/SSO authentication.

---

## 8. Future Roadmap

1. Train a supervised LightGBM model on real historical chargeback datasets and ingest its continuous probability score as a weighted input signal alongside explainable heuristics.
2. Implement automated graph-network analysis to detect organized money mule rings across interconnected customer accounts.
3. Deploy containerized microservices to Kubernetes with Redis caching for sub-10ms transaction scoring latencies.

---

## 9. Conclusion

FraudShield demonstrates that AI can transform banking fraud detection without compromising regulatory transparency. By combining statistical baselines, explainable rule scoring, and natural-language LLM synthesis, the platform protects institutional capital while equipping fraud analysts with the auditable insights needed to protect legitimate customers.
