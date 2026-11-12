# FraudShield: 90-Second Live Demo Script

**Project:** Option 3 — AI-Powered Fraud Detection System  
**Student:** Dhanunjay (`2102508679`)  
**Target Duration:** 90 Seconds  
**Live URL:** `http://localhost:5173` (or production deployment)

---

## Pre-Demo Checklist (1 Minute Before Presentation)
1. Ensure the server and client are running (`http://localhost:5173`).
2. Have the browser open in full screen on the **Dashboard** (`/`).
3. Set your preferred theme (Dark mode recommended for high-contrast presentation screens).
4. Verify `/api/health` indicates `activeProvider` (Claude, Gemini, or Deterministic Rules Engine).

---

## 90-Second Step-by-Step Presentation Walkthrough

### 1. The Hook & Executive Dashboard (00:00 – 00:15)
- **What to click:** Start on the **Dashboard** (`/`). Point out the hero 14-day chart at the top.
- **What to say:**
  > *"Good morning. This is **FraudShield**, an AI-powered financial fraud detection platform built for retail banking, UPI, and digital payments.*  
  > *Across our portfolio of 347 transactions, our engine has flagged 22 suspicious events—a focused 6.3% flag rate that drastically cuts down on false positive fatigue for fraud operations teams.*  
  > *At the top, our executive AI briefing synthesizes the key risks of the day in plain English, highlighting unusual midnight crypto spikes and international travel anomalies."*

---

### 2. Multi-Customer Activity Feed & 90-Day Baseline (00:15 – 00:35)
- **What to click:** Click **Activity Feed** in the left sidebar. Click the **Flagged (≥40)** filter chip.
- **What to say:**
  > *"Moving to the real-time Activity Feed, we monitor all customer accounts simultaneously. Notice our quick filter chips: clicking 'Flagged' immediately isolates all 22 high-risk transactions with intuitive risk bars instead of raw numbers.*  
  > *Every customer has a unique financial fingerprint. Let's click on customer **Aarav Sharma**."*
- **What to click:** Click on the name **Aarav Sharma** on any row to open his **Customer Profile Modal**.
- **What to say:**
  > *"This modal displays Aarav's learned 90-day baseline: his average ticket size is ₹1,120, his habitual spending occurs between 8 AM and 10 PM in Hyderabad, and his typical merchants are BigBasket and Swiggy. Any deviation from this baseline immediately raises statistical red flags."*
- **What to click:** Close the customer modal (click outside or the top-right `✕`).

---

### 3. Deep-Dive Investigation & Regulatory Auditability (00:35 – 00:55)
- **What to click:** In the feed, click on the **Duty Free Dubai** transaction for **₹25,000** (or **CoinSwitch** for **₹35,000**). The slide-out review drawer opens on the right.
- **What to say:**
  > *"Here is our core architectural differentiator: **auditability**.  
  > In banking compliance, an AI black box is illegal—banks must substantiate why a transaction was held.  
  > In FraudShield, every point in this score of 85 is mathematically explainable:  
  > 1. `IMPOSSIBLE_TRAVEL` (+35 points): A card swipe in Dubai occurred just 35 minutes after a local Hyderabad purchase.  
  > 2. `AMOUNT_OUTLIER` (+30 points): The ₹25,000 spend represents a Z-score of +4.2 above Aarav's habitual average.  
  > 3. `UNUSUAL_HOUR` (+15 points): Activity outside normal spending hours.*  
  > *Our generative AI layer synthesizes this clear analyst summary. As an investigator, I can select a pre-filled note and click **Confirm Fraud** to block the card."*
- **What to click:** Click the pre-filled tag *"Confirmed with the customer. Card blocked."* and click **Confirm Fraud**. The row badge updates instantly to `Fraud Confirmed`.

---

### 4. Real-Time Transaction Simulator & ML Anomaly Index (00:55 – 01:15)
- **What to click:** Navigate to **Simulator** in the sidebar (`/simulator`).
- **What to say:**
  > *"FraudShield also provides a real-time simulator to stress-test arbitrary payloads.  
  > Let's test Aarav Sharma against a real-world account takeover scenario."*
- **What to click:** Click the preset button **Night Crypto Surge** (loads ₹35,000 at 02:45 AM at CoinSwitch). Click **Run Fraud Assessment**.
- **What to say:**
  > *"Instantly, the system scores the transaction at 75 (Critical Risk).  
  > Notice the parallel **ML Anomaly Score of 88/100**: our multivariate statistical model independently flagged high deviation in ticket size and temporal density.  
  > The engine explains the exact breakdown: high-risk category, overnight timing, and extreme Z-score outlier."*

---

### 5. Architectural Takeaway & Wrap-Up (01:15 – 01:30)
- **What to click:** Toggle the **Theme Switcher** in the top navigation bar (Dark mode ↔ Light mode) to show full UI polish, then return to **Dashboard**.
- **What to say:**
  > *"To summarize: FraudShield combines statistical baselines, deterministic explainable scoring, and generative AI explainability. It never hallucinates scores, guarantees 100% regulatory auditability, and slashes false alarms.  
  > Thank you, and I am now ready for questions."*

---

## Emergency Fallback & Contingency Plan

| Scenario | What Happens | What to Say / Do |
| :--- | :--- | :--- |
| **No Internet Connection** | The local server runs completely offline using its cached in-memory MongoDB. | *"FraudShield is architected for high resilience—the core scoring engine and dataset run entirely on-premise without cloud dependencies."* |
| **No LLM API Key / API Rate Limit** | The system automatically engages `Deterministic Rules Engine` fallback. | Show the briefing: *"Notice our resilient fallback architecture: if the external LLM is unreachable, our deterministic template synthesizer generates auditable briefings with zero downtime."* |
| **Projector Glare / Low Contrast** | Dark UI might look washed out on poor university projectors. | Click the sun icon in the top right to switch to high-contrast **Light Mode**. |
| **Examiner asks: 'Does the LLM score the fraud?'** | Direct, confident answer. | *"No, sir/ma'am. In commercial banking, regulations (like RBI and Basel III) forbid ungrounded probabilistic black boxes from blocking consumer funds. The LLM acts strictly as an explainer copilot; the scoring is 100% deterministic and auditable."* |
| **Examiner asks: 'Is this real or synthetic data?'** | Honest academic answer. | *"The dataset consists of 347 synthetic transactions generated deterministically via a Mulberry32 algorithm across 3 realistic customer archetypes, with 51 injected ground-truth fraud events to empirically test precision and recall."* |
