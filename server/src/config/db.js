import mongoose from 'mongoose';

let memoryServer = null;

// Connects to MongoDB.
// 1. USE_MEMORY_DB=true -> immediately starts in-memory MongoDB.
// 2. Reachable MONGODB_URI -> connects to real database.
// 3. Fallback -> starts in-memory MongoDB so app runs with zero setup.
export async function connectDB() {
  mongoose.set('strictQuery', true);
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fraudshield';
  const allowMemoryFallback = process.env.ALLOW_MEMORY_DB !== 'false';

  if (process.env.USE_MEMORY_DB === 'true') {
    return startMemoryServer('USE_MEMORY_DB environment flag enabled');
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    console.log(`[DATABASE] Connected to external MongoDB at ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    return { mode: 'external', uri };
  } catch (err) {
    if (!allowMemoryFallback) throw err;
    console.warn(`[DATABASE] External MongoDB at ${uri} unreachable (${err.message}).`);
    return startMemoryServer('external connection failed, using demo fallback');
  }
}

async function startMemoryServer(reason) {
  let MongoMemoryServer;
  try {
    ({ MongoMemoryServer } = await import('mongodb-memory-server'));
  } catch {
    throw new Error(
      'No external MongoDB is reachable and mongodb-memory-server package is not installed. ' +
        'Please run "npm install" in the /server directory, or start a local MongoDB service.',
    );
  }

  console.log(`[DATABASE] Starting in-memory MongoDB (${reason})...`);

  // Protect against hanging indefinitely if binary download is blocked
  const memoryServerPromise = MongoMemoryServer.create({
    instance: { dbName: 'fraudshield' },
  });

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(
      () =>
        reject(
          new Error(
            'In-memory MongoDB startup timed out after 25s. ' +
              'If this is your first run, pre-cache the binary using "npm run cache-mongo", ' +
              'or start a local MongoDB on mongodb://127.0.0.1:27017.',
          ),
        ),
      25_000,
    ),
  );

  try {
    memoryServer = await Promise.race([memoryServerPromise, timeoutPromise]);
    const memUri = memoryServer.getUri('fraudshield');
    await mongoose.connect(memUri);
    console.log(`[DATABASE] In-memory MongoDB online: ${memUri} (Demo mode: data is ephemeral and resets on server restart).`);
    return { mode: 'memory', uri: memUri };
  } catch (err) {
    throw new Error(`In-Memory MongoDB failed to initialize: ${err.message}`);
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
