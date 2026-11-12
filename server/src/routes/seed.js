import { Router } from 'express';
import { seedDatabase } from '../seed/sampleData.js';
import { HttpError } from '../utils/validate.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Replaces all data with a realistic demo dataset.
// Protected by ADMIN_KEY header; permanently disabled if ADMIN_KEY is missing in production.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    if (process.env.ALLOW_SEED === 'false') {
      throw new HttpError(403, 'Demo seeding is disabled on this server');
    }

    if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_KEY) {
      throw new HttpError(403, 'Demo seeding is permanently disabled in production without ADMIN_KEY configured');
    }

    if (process.env.ADMIN_KEY) {
      const providedKey = req.headers['x-admin-key'];
      if (!providedKey || providedKey !== process.env.ADMIN_KEY) {
        throw new HttpError(401, 'Unauthorized: Valid X-Admin-Key header required');
      }
    }

    res.json(await seedDatabase({ reset: true }));
  }),
);

export default router;
