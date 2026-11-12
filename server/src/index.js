import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import Transaction from './models/Transaction.js';
import { seedDatabase } from './seed/sampleData.js';
import { getAiConfig } from './services/aiExplainer.js';

const port = Number(process.env.PORT) || 5000;

connectDB()
  .then(async ({ mode }) => {
    // So the dashboard is never blank on a fresh in-memory database, seed it automatically.
    if (mode === 'memory' && process.env.ALLOW_SEED !== 'false') {
      const existing = await Transaction.estimatedDocumentCount();
      if (existing === 0) {
        const result = await seedDatabase({ reset: false });
        console.log(`[SEED] Auto-populated in-memory demo database: ${result.inserted} transactions (${result.flagged} flagged).`);
      }
    }

    app.listen(port, () => {
      const ai = getAiConfig();
      console.log('----------------------------------------------------------------');
      console.log(`🛡️  FraudShield API running on http://localhost:${port}`);
      console.log(`💾  Database Mode: ${mode === 'memory' ? 'In-Memory Demo (ephemeral)' : 'External MongoDB'}`);
      console.log(`🤖  AI Intelligence: ${ai.enabled ? `${ai.provider.toUpperCase()} [${ai.model}]` : 'Deterministic Rules Only'}`);
      console.log('----------------------------------------------------------------');
    });
  })
  .catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
