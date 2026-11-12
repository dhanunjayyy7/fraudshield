import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import Transaction from './models/Transaction.js';
import { seedDatabase } from './seed/sampleData.js';
import transactionRoutes from './routes/transactions.js';
import analyticsRoutes from './routes/analytics.js';
import customerRoutes from './routes/customers.js';
import seedRoutes from './routes/seed.js';
import { getAiConfig, aiEnabled } from './services/aiExplainer.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();
let dbMode = 'unknown';

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  const ai = getAiConfig();
  res.json({
    status: 'ok',
    aiEnabled: ai.enabled,
    provider: ai.provider,
    model: ai.model,
    db: dbMode,
  });
});

app.use('/api/customers', customerRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/seed', seedRoutes);

app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT) || 5000;

connectDB()
  .then(async ({ mode }) => {
    dbMode = mode;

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
