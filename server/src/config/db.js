import mongoose from 'mongoose';

let memoryServer = null;

// Connects to MongoDB. Order of preference:
//   1. USE_MEMORY_DB=true           -> always use an in-memory MongoDB (no install needed).
//   2. A reachable MONGODB_URI      -> use that real database.
//   3. URI unreachable + fallback   -> spin up an in-memory MongoDB so the app still runs.
// The in-memory database lives only while the server is running; its data resets on restart.
export async function connectDB() {
  mongoose.set('strictQuery', true);
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fraudshield';
  const allowMemoryFallback = process.env.ALLOW_MEMORY_DB !== 'false';

  if (process.env.USE_MEMORY_DB === 'true') {
    return startMemoryServer('USE_MEMORY_DB is set');
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
    return { mode: 'external' };
  } catch (err) {
    if (!allowMemoryFallback) throw err;
    console.warn(`Could not reach MongoDB at ${uri} (${err.message}).`);
    return startMemoryServer('no reachable MongoDB');
  }
}

async function startMemoryServer(reason) {
  let MongoMemoryServer;
  try {
    ({ MongoMemoryServer } = await import('mongodb-memory-server'));
  } catch {
    throw new Error(
      'No MongoDB is reachable and the in-memory fallback is not installed. ' +
        'Either start MongoDB / set MONGODB_URI, or run "npm install" in the server folder.',
    );
  }
  console.log(`Starting an in-memory MongoDB (${reason}). Data resets when the server stops.`);
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri('fraudshield'));
  return { mode: 'memory' };
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
