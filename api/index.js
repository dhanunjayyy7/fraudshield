import app from '../server/src/app.js';
import { connectDB } from '../server/src/config/db.js';

// Vercel Serverless Function handler
export default async function handler(req, res) {
  try {
    await connectDB();
    return app(req, res);
  } catch (err) {
    console.error('[VERCEL SERVERLESS ERROR]', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: err.message,
    });
  }
}
