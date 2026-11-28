import mongoose from "mongoose";

const globalForMongoose = globalThis as unknown as {
  _mongoose?: { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
};
const cached = (globalForMongoose._mongoose ??= { conn: null, promise: null });

export async function connectDb() {
  if (cached.conn) return cached.conn;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  cached.promise ??= mongoose
    .connect(uri, {
      bufferCommands: false,
      // Small pool + bounded wait: friendly to serverless (Vercel) and Atlas connection limits.
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 15_000,
    })
    .catch((err) => {
      cached.promise = null; // don't cache a failed connection attempt (e.g. a DNS blip)
      throw err;
    });
  cached.conn = await cached.promise;
  return cached.conn;
}
