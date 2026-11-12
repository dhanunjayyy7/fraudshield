# FraudShield: AI-Powered Fraud Detection System

**Course:** AI for Finance, CIA-2
**Student:** [Your full name]
**USN:** [Your USN]
**Project:** Option 3, AI-Powered Fraud Detection System

---

## 1. Problem

Banks and payment providers lose money to card fraud, account takeover, and mule transfers. Fraud teams
get thousands of alerts a day, and most of them are false alarms. A system that flags too much wastes
analyst time. A system that flags too little lets losses through. Analysts also need a reason for each
flag so they can explain a hold or decline to the customer.

## 2. Solution

FraudShield scores every transaction on a 0 to 100 scale against that customer's own history. It flags
transactions at or above 40 for review. For each flag it explains the cause in plain language, and it
records the analyst's final decision so the team can measure how accurate the flags are.

## 3. How AI is used

The project combines two kinds of AI and keeps them in separate roles.

| Layer | Technique | Role |
| --- | --- | --- |
| Scoring | Statistical baselines (z-score against each customer's own history), behavioural rules (velocity, travel, time-of-day, duplicates, new merchants) | Decides the score. Every point is traceable to a named signal. |
| Explanation | Large language model (Claude) | Writes a three-to-four-sentence analyst note for each flag, and a daily risk briefing from aggregated metrics. |
| Fallback | Template-based text | Used when no API key is configured or the API fails, so the app always works. |

**Why not let the LLM score transactions?** A bank must justify each hold or decline to a regulator.
An LLM's score cannot be audited the same way, so the decision stays with explainable rules. The LLM
makes those decisions easy for humans to read. Its prompts include only the signals and transaction
fields it needs, and it is told not to invent data.

**AI-assisted development.** I used AI tools to help design the architecture, draft the engine rules, and
review the code. I checked each rule against its unit test and ran the full API against a real MongoDB
instance.

## 4. Features

- **Fraud engine:** eight signals, including amount outlier, velocity (4+ transactions in 10 minutes),
  duplicate charges, impossible travel (a city change within an hour), high-risk categories (crypto,
  gambling, wire transfers, cash advances), unusual hour (00:00 to 05:00 IST), first-time high-value
  merchants, and round-figure transfers.
- **Review workflow:** analysts mark each flag as legitimate or confirmed fraud, with a note.
- **Dashboard:** totals, flag rate, review queue, precision (confirmed fraud as a share of reviewed flags),
  risk distribution, 14-day trend, top signals, and amount at risk.
- **Simulator:** score a custom transaction, or load a scenario to see how the engine responds.
- **Demo data:** about 350 scored transactions for three customers, generated deterministically.

## 5. Technology

- **Frontend:** React 18 with Vite. Custom CSS with theme tokens, dark mode, and a responsive layout that
  turns the transaction table into cards on phones.
- **Backend:** Node.js, Express, Mongoose, MongoDB. Input validation with per-field error messages, and a
  central error handler.
- **Testing:** Node's built-in test runner. Ten unit tests cover each engine signal, the score cap, the
  risk bands, and the rule that the engine ignores future transactions.

## 6. Results

Testing against the seeded dataset (141 transactions for one customer, 350 across three):

| Metric | Value (Aarav Sharma, 141 transactions) |
| --- | --- |
| Transactions scored | 141 |
| Flagged (score 40 or more) | 7 (5%) |
| Critical or high risk | 5 critical, 0 high |
| Precision of reviewed flags | 66.7% |

The numbers vary with the seed and date. In the demo, the injected fraud events (a 3 AM crypto purchase,
a card used abroad after a local purchase, a wire transfer to an unverified payee, and bursts of gift-card
purchases) are the cases that produce the highest scores.

I also checked the full flow in the browser: the dashboard renders the metrics and AI briefing, the
transaction feed filters by risk, a flagged transaction opens with its signals and analyst note, and the
simulator scores a custom transaction.

## 7. Limitations

- **No login or roles.** This is an internal analyst tool. A bank deployment needs authentication and audit logs.
- **Hand-set thresholds.** A production system would fit weights to labelled data. The rules here stay in
  place as explainable guardrails.
- **Precision only.** Recall, meaning fraud the system missed, needs chargeback data that is not in the demo.
- **Synthetic data.** The demo uses generated transactions, not real customer data.

## 8. Future work

1. Train an isolation forest on the transaction history and combine it with the rules.
2. Add per-customer feedback loops, so confirmed fraud updates each customer's baseline.
3. Add authentication, role-based access, and an audit trail.
4. Deploy the API and database, for example on Render with MongoDB Atlas.

## 9. Conclusion

FraudShield shows that AI can help a fraud team without becoming a black box. The rules decide, every
flag comes with its reasons, and the language model makes those reasons quick to read. The review loop
then measures whether the system is getting better.
