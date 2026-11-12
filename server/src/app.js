import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import transactionRoutes from './routes/transactions.js';
import analyticsRoutes from './routes/analytics.js';
import customerRoutes from './routes/customers.js';
import seedRoutes from './routes/seed.js';
import { getAiConfig } from './services/aiExplainer.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || true,
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));

// Health endpoint reports database status and active AI model/provider
app.get('/api/health', (req, res) => {
  const ai = getAiConfig();
  res.json({
    status: 'ok',
    aiEnabled: ai.enabled,
    provider: ai.provider,
    model: ai.model,
    env: process.env.NODE_ENV || 'development',
  });
});

// Also support /health directly in case /api prefix was rewritten by reverse proxy
app.get('/health', (req, res) => {
  const ai = getAiConfig();
  res.json({
    status: 'ok',
    aiEnabled: ai.enabled,
    provider: ai.provider,
    model: ai.model,
    env: process.env.NODE_ENV || 'development',
  });
});

// Register routers on both /api and root paths for maximum serverless compatibility
const apiRouter = express.Router();
apiRouter.use('/customers', customerRoutes);
apiRouter.use('/transactions', transactionRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/seed', seedRoutes);

app.use('/api', apiRouter);
app.use('/', apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
