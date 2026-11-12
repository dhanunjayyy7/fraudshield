// Usage: npm run seed   (connects to MONGODB_URI and loads the demo dataset)
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { seedDatabase } from './sampleData.js';

try {
  await connectDB();
  const result = await seedDatabase({ reset: true });
  console.log('Demo data loaded:', result);
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
