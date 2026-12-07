import { MongoClient } from "mongodb";

const state = globalThis as typeof globalThis & { moonysMongo?: Promise<MongoClient> };

export function resolveMongoDbName(): string {
  return (process.env.MONGO_DATABASE || process.env.MONGO_DB_NAME || "moonys").trim() || "moonys";
}

export async function mongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) throw new Error("MONGO_URI chưa được cấu hình");
  if (!state.moonysMongo) {
    const client = new MongoClient(uri, {
      promoteLongs: false,
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 10_000,
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 45_000,
      retryWrites: true,
      appName: "moonys-miniapp",
    });
    state.moonysMongo = client.connect().catch(async (error: unknown) => {
      delete state.moonysMongo;
      await client.close().catch(() => undefined);
      throw error;
    });
  }
  return state.moonysMongo;
}

export async function moonysDb() {
  return (await mongoClient()).db(resolveMongoDbName());
}

export async function pingDatabase(): Promise<{ ok: true; latencyMs: number }> {
  const start = performance.now();
  await (await moonysDb()).command({ ping: 1 });
  return { ok: true, latencyMs: Math.round(performance.now() - start) };
}
