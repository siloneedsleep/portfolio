import { type Db, MongoClient } from "mongodb";

const state = globalThis as typeof globalThis & {
  moonysMongo?: Promise<MongoClient>;
  moonysIndexes?: Promise<void>;
};

export function resolveMongoDbName(): string {
  return (process.env.MONGO_DATABASE || process.env.MONGO_DB_NAME || "moonys").trim() || "moonys";
}

export async function mongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) throw new Error("MONGO_URI chưa được cấu hình");
  if (!state.moonysMongo) {
    const client = new MongoClient(uri, {
      promoteLongs: false,
      maxPoolSize: 8,
      minPoolSize: 0,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 8_000,
      connectTimeoutMS: 8_000,
      socketTimeoutMS: 30_000,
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

export function ensureMoonysIndexes(db: Db): Promise<void> {
  if (!state.moonysIndexes) {
    const roomCollections = [
      "miniapp_uno_rooms",
      "miniapp_chess_rooms",
      "miniapp_caro_rooms",
      "miniapp_connect4_rooms",
    ];
    state.moonysIndexes = Promise.allSettled([
      db
        .collection("discord_users_cache")
        .createIndexes([
          { key: { guild_id: 1, user_id: 1 }, unique: true },
          { key: { guild_id: 1, display_name: 1 } },
          { key: { guild_id: 1, username: 1 } },
        ]),
      db
        .collection("discord_roles_cache")
        .createIndex({ guild_id: 1, role_id: 1 }, { unique: true }),
      db
        .collection("user_bot_bans")
        .createIndexes([
          { key: { guild_id: 1, user_id: 1 }, unique: true },
          { key: { expires_at: 1 } },
          { key: { guild_id: 1, active: 1, expires_at: 1 } },
        ]),
      db
        .collection("records")
        .createIndexes([
          { key: { bucket: 1, guild: 1, score: -1, key: 1 } },
          {
            key: {
              bucket: 1,
              guild: 1,
              "body.infinite_balance": -1,
              "body.wallet": -1,
            },
          },
        ]),
      db
        .collection("user_game_stats")
        .createIndexes([
          { key: { guild_id: 1, chess_elo: -1, chess_wins: -1 } },
          { key: { guild_id: 1, uno_wins: -1, uno_points: -1 } },
          { key: { guild_id: 1, best_2048: -1, best_2048_tile: -1 } },
          { key: { guild_id: 1, caro_wins: -1, connect4_wins: -1 } },
        ]),
      ...roomCollections.map((name) =>
        db.collection(name).createIndexes([
          { key: { roomId: 1 }, unique: true },
          { key: { guildId: 1, status: 1, updatedAt: -1 } },
          { key: { guildId: 1, discordChannelId: 1, status: 1, updatedAt: -1 } },
          { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
        ]),
      ),
    ]).then(() => undefined);
  }
  return state.moonysIndexes;
}

export async function moonysDb(): Promise<Db> {
  const db = (await mongoClient()).db(resolveMongoDbName());
  void ensureMoonysIndexes(db);
  return db;
}

export async function pingDatabase(): Promise<{ ok: true; latencyMs: number }> {
  const start = performance.now();
  await (await moonysDb()).command({ ping: 1 });
  return { ok: true, latencyMs: Math.round(performance.now() - start) };
}
