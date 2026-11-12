import { Router } from 'express';
import { seedDatabase } from '../seed/sampleData.js';
import { HttpError } from '../utils/validate.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Replaces all data with a realistic demo dataset. Disabled unless ALLOW_SEED=true.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    if (process.env.ALLOW_SEED !== 'true') {
      throw new HttpError(403, 'Demo seeding is disabled on this server');
    }
    res.json(await seedDatabase({ reset: true }));
  }),
);

export default router;
