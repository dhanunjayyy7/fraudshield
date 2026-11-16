import mongoose from 'mongoose';
import dns from 'node:dns';

// On some Windows setups Node's bundled DNS resolver returns ECONNREFUSED on SRV lookups
// against the system DNS, which breaks `mongodb+srv://` Atlas URIs. Force public resolvers so
// Atlas connects cleanly from local dev. Harmless in production (Vercel already uses good DNS).
try {
  dns.setServers(['1.1.1.1', '1.0.0.1', '8.8.8.8', '8.8.4.4']);
} catch {
  // Non-fatal; the default resolver may still work.
}

let memoryServer = null;

// Cache the Mongoose connection across serverless invocations
let cached = global.mongooseConnection;
if (!cached) {
  cached = global.mongooseConnection = { conn: null, promise: null };
}

// Connects to MongoDB.
// In production: Requires MONGODB_URI, caches connection, never loads mongodb-memory-server.
// In development:
// 1. USE_MEMORY_DB=true -> immediately starts in-memory MongoDB.
// 2. Reachable MONGODB_URI -> connects to real database.
// 3. Fallback -> starts in-memory MongoDB so app runs with zero setup.
export async function connectDB() {
  // STORAGE_MODE=memory skips MongoDB entirely and keeps records in a process-global JS store.
  // This is how the public Vercel demo runs, since mongodb-memory-server cannot run on Vercel's
  // serverless functions. The models/Transaction.js facade routes reads/writes to that store.
  if ((process.env.STORAGE_MODE || '').toLowerCase() === 'memory') {
    console.log('[DATABASE] Storage mode: in-process memory store (serverless demo mode).');
    return { mode: 'memory', uri: 'memory://fraudshield' };
  }

  mongoose.set('strictQuery', true);

  const isProd = process.env.NODE_ENV === 'production';
  const uri = process.env.MONGODB_URI || (isProd ? null : 'mongodb://127.0.0.1:27017/fraudshield');

  if (isProd) {
    if (!uri) {
      throw new Error(
        'Production environment requires MONGODB_URI to be configured. ' +
        'Please set MONGODB_URI in your Vercel project environment variables.'
      );
    }

    if (cached.conn && mongoose.connection.readyState === 1) {
      return { mode: 'external', uri };
    }

    if (!cached.promise) {
      const opts = {
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
      };
      cached.promise = mongoose.connect(uri, opts).then((m) => m);
    }

    try {
      cached.conn = await cached.promise;
      console.log(`[DATABASE] Connected to MongoDB Atlas in production.`);
      return { mode: 'external', uri };
    } catch (err) {
      cached.promise = null;
      throw new Error(`Failed to connect to production MongoDB: ${err.message}`);
    }
  }

  // Development mode:
  if (cached.conn && mongoose.connection.readyState === 1) {
    return { mode: 'external', uri };
  }

  const allowMemoryFallback = process.env.ALLOW_MEMORY_DB !== 'false';

  if (process.env.USE_MEMORY_DB === 'true') {
    return startMemoryServer('USE_MEMORY_DB environment flag enabled');
  }

  try {
    // Atlas over mongodb+srv:// can take several seconds for the SRV + TLS handshake, especially
    // on the first connection from a cold DNS cache. 15s is generous but still fails fast if the
    // credentials or network are wrong.
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
    console.log(`[DATABASE] Connected to external MongoDB at ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    return { mode: 'external', uri };
  } catch (err) {
    if (!allowMemoryFallback) throw err;
    console.warn(`[DATABASE] External MongoDB unreachable: ${err.message}`);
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
