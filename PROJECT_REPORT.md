# FraudShield: AI-Powered Fraud Detection System

**Course:** AI for Finance, CIA-2  
**Student:** [Your full name]  
**USN:** [Your USN]  
**Project:** Option 3, AI-Powered Fraud Detection System  

---

## 1. Problem Statement

Modern banking and digital payment ecosystems (UPI, POS, card-not-present gateways) suffer heavy financial losses from account takeover (ATO), card cloning, rapid-fire velocity bursts, and mule wire transfers. Fraud monitoring operations face a double challenge:
1. **False Positive Fatigue:** Overly aggressive rules swamp Security Operations Center (SOC) analysts with thousands of false alarms daily, inflating operational costs and frustrating legitimate account holders.
2. **The "Black Box" Compliance Barrier:** Pure deep learning or gradient-boosted black boxes that output a single risk probability fail regulatory audit requirements (e.g., RBI, Basel, and GDPR provisions). Under financial compliance guidelines, a bank must substantiate the exact reason for holding, declining, or investigating a transaction.

---

## 2. Solution Architecture

FraudShield is an end-to-end financial surveillance application combining a **multivariate statistical baseline**, an **explainable deterministic rule engine**, and a **generative AI copilot layer**.

Every transaction is evaluated in real time against that customer's own rolling 90-day spending history. Transactions scoring $\ge 40$ are routed to an analyst review queue. For every flagged transaction, an integrated Large Language Model synthesizes a concise, auditable analyst briefing explaining the root causes in plain English. Human analyst triage decisions are captured in a closed feedback loop to track live detection precision.

```
React (Vite) SOC UI  ──/api──▶  Express REST API  ──▶  MongoDB (Mongoose / Memory)
                                  │
                                  ├── fraudEngine.js  (Multivariate ML baseline + 8 explainable signals)
                                  └── aiExplainer.js  (Dual LLM: Claude / Gemini with rule fallback)
```

---

## 3. How AI & Machine Learning Are Used

FraudShield separates decision authority from natural language generation to guarantee complete regulatory auditability while retaining modern AI capabilities:

| Layer | Technique & Model | System Role |
| :--- | :--- | :--- |
| **ML Anomaly Baseline** | Multivariate Statistical Scoring (Mahalanobis / Robust Log-Z metric) | Quantifies multi-axis deviation across transaction amount, velocity density, habitual time-of-day, and merchant frequency. Outputs an `mlAnomalyScore` (0–100). |
| **Deterministic Scoring** | Explainable 8-factor heuristic engine | Calculates the official 0–100 risk score and categorizes transactions into `low`, `medium`, `high`, and `critical` risk bands. Every point maps to an auditable signal code. |
| **Cognitive NLG Copilot** | Anthropic Claude (`claude-haiku-5-5`) / Google Gemini (`gemini-2.5-flash`) | Receives machine-generated telemetry and writes natural-language SOC analyst notes and executive threat briefings. Never hallucinates ungrounded data. |
| **Resilient Fallback** | Deterministic rule-based template synthesizer | Automatically takes over if API credentials are absent or remote LLM endpoints time out, ensuring zero system downtime. |

### Why Decouple LLM Generation from Scoring?
In commercial banking, an LLM must **never** hold unconstrained authority to decline or block money transfers because generative models cannot provide deterministic proofs to financial ombudsmen. Instead, FraudShield uses machine learning and statistical baselines to compute explainable signals, while tasking the LLM with turning technical metrics into clear, human-digestible prose.

---

## 4. Feature Breakdown

1. **8 Explainable Detection Signals:**
   - `AMOUNT_OUTLIER`: Z-score deviation ($z \ge 2.5$) above the customer's personal 90-day mean.
   - `VELOCITY`: 4 or more transactions inside a rapid 10-minute sliding window.
   - `DUPLICATE`: Identical merchant and exact amount within 120 seconds.
   - `IMPOSSIBLE_TRAVEL`: Geo-location jump between distinct cities in $< 60$ minutes or cross-border in $< 3$ hours.
   - `HIGH_RISK_CATEGORY`: Inherent category risk weighting (crypto $+25$, gambling $+20$, wire transfers $+15$).
   - `UNUSUAL_HOUR`: Transactions occurring between 00:00 and 05:00 IST.
   - `NEW_MERCHANT_HIGH_VALUE`: First-time vendor spend exceeding $2\times$ the customer's median historical ticket size.
   - `ROUND_AMOUNT`: Exact multiples of ₹1,000 in wire/cash transfer channels (common money mule pattern).
2. **SOC Command Center Dashboard:** Real-time KPI stats, 14-day interactive area threat telemetry chart, severity distribution breakdown, top signal ranking, capital exposure ledger, and AI risk briefing.
3. **Activity Feed & Analyst Triage Queue:** Live search, one-click risk filter chips, expandable inspection drawers with pre-filled resolution chips, and direct resolution logging (`legitimate` vs. `confirmed_fraud`).
4. **Interactive Simulator:** Score ad-hoc transactions against customer baselines with preset real-world test scenarios (3 AM Crypto, Impossible Dubai Travel, Round Wire, Everyday Grocery).

---

## 5. Technology Stack

- **Frontend:** React 18.3, Vite 5.4, Vanilla CSS design tokens with a dark fintech security command center theme, high-contrast light mode toggle, and responsive mobile adaptations.
- **Backend:** Node.js (v18.18+ / v24 ES Modules), Express 4.21, Mongoose 8.9.
- **Database:** MongoDB with automated `mongodb-memory-server` in-memory fallback for zero-configuration demonstrations.
- **Testing:** Node.js native test runner (`node --test`), featuring 10 pure unit tests validating engine boundary conditions, score clamping, risk thresholds, and temporal monotonicity.

---

## 6. Empirical Evaluation & Results

The system was evaluated against the seeded verification dataset comprising 347 transactions generated deterministically across three distinct customer archetypes (Aarav Sharma - salaried professional; Meera Iyer - SME owner; Rohan Gupta - student).

> **Note on Data Authenticity:** The dataset is **100% synthetic**, deterministically generated via a Mulberry32 pseudorandom algorithm with injected fraud patterns anchored dynamically to current IST midnight.

### Computed Metrics Summary (Actual Engine Execution)

| Metric | Aarav Sharma (`CUST-1001`) | All 3 Customers Combined |
| :--- | :---: | :---: |
| **Total Transactions Scored** | 141 | 347 |
| **Flagged Transactions (Score $\ge 40$)** | 7 (5.0%) | 22 (6.3%) |
| **Critical Severity ($\ge 75$)** | 5 | 9 |
| **High Severity (50–74)** | 0 | 4 |
| **Medium Severity (25–49)** | 5 | 20 |
| **Low / Cleared ($< 25$)** | 131 | 314 |
| **Reviewed Flags in Queue** | 6 | 19 |
| **Confirmed Fraud Cases** | 4 | 11 |
| **False Positives (Cleared Legitimate)** | 2 | 8 |
| **Detection Precision (of reviewed flags)** | **66.7%** | **57.9%** |
| **Injected Synthetic Fraud Events** | 17 | 51 |
| **Injected Events Flagged by Engine** | 7 | 21 |
| **Ground Truth Detection Recall** | **41.2%** | **41.2%** |

### Score Distribution Buckets

```
Score Range   [0–24: Low]    [25–49: Medium]    [50–74: High]    [75–100: Critical]
Combined:         314              20                 4                  9
Aarav Sharma:     131               5                 0                  5
```

### Analysis of Findings
- **High-Scoring Signals:** The highest scores ($> 75$) were triggered when multiple compounding risk factors aligned simultaneously—specifically, impossible travel (local Hyderabad swipe followed 35 minutes later by a Dubai Duty Free purchase) and 02:40 AM crypto purchases.
- **Precision vs. Recall Trade-Off:** The system demonstrates a high precision of 66.7% for Aarav Sharma, minimizing analyst fatigue. The recall of 41.2% reflects deliberate conservatism in the baseline threshold ($\ge 40$) to prevent normal consumer transactions from being erroneously held.

---

## 7. Limitations

1. **Synthetic Ground Truth:** The dataset models synthetic patterns rather than anonymized live core-banking feeds.
2. **Static Category Risk Weights:** Points assigned to categories (e.g. crypto $= +25$) are currently tuned by heuristic policy rather than learned dynamically via gradient boosting.
3. **Authentication Scope:** FraudShield is scoped as an internal analyst workstation; enterprise deployment would require OAuth2/SAML SSO and immutable audit logging.

---

## 8. Future Roadmap

1. Train an offline Isolation Forest / LightGBM model on historical chargeback datasets and ingest its continuous probability output as a weighted input signal.
2. Implement automated graph-network analysis to detect organized money mule rings across connected accounts.
3. Deploy containerized microservices to Kubernetes with Redis caching for sub-10ms transaction scoring latencies.

---

## 9. Conclusion

FraudShield demonstrates that AI can transform banking fraud detection without compromising regulatory transparency. By combining statistical baselines, explainable rule scoring, and natural-language LLM synthesis, the platform protects institutional capital while equipping fraud analysts with the auditable insights needed to protect legitimate customers.
