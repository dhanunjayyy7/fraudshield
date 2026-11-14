// Vercel Serverless Function entry point for the FraudShield API.
//
// On every invocation:
//  1. Ensure the "database" is ready. For STORAGE_MODE=memory this is instant (in-process).
//     For STORAGE_MODE=mongo it caches a Mongoose connection across warm invocations.
//  2. Seed demo data once per container, so the dashboard is never empty on first open.
//  3. Forward the request to the Express app.
//
// If a seed fails the request still proceeds; the dashboard just shows zero state until manually
// seeded. Errors are logged, never silently swallowed.

// Default to the in-memory demo store on Vercel so a MongoDB URI is not required.
// If MONGODB_URI is configured in the Vercel project, set STORAGE_MODE=mongo to use it.
process.env.STORAGE_MODE = process.env.STORAGE_MODE || 'memory';
process.env.NODE_ENV = process.env.NODE_ENV || 'production';

import app from '../server/src/app.js';
import { connectDB } from '../server/src/config/db.js';
import Transaction, { isMemoryMode } from '../server/src/models/Transaction.js';
import { seedDatabase } from '../server/src/seed/sampleData.js';

let readyPromise = null;

async function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDB();
      if (isMemoryMode) {
        const count = await Transaction.estimatedDocumentCount();
        if (count === 0) {
          const result = await seedDatabase({ reset: false });
          console.log(`[SEED] Demo data primed on cold start: ${result.inserted} transactions.`);
        }
      }
    })();
    // If the promise rejects, allow a retry on the next request rather than permanently failing.
    readyPromise.catch(() => {
      readyPromise = null;
    });
  }
  return readyPromise;
}

export default async function handler(req, res) {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[VERCEL SERVERLESS ERROR]', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: err.message,
    });
  }
}
