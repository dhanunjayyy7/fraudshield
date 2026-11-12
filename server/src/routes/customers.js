import { Router } from 'express';
import { CUSTOMERS } from '../config/constants.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(CUSTOMERS);
});

export default router;
