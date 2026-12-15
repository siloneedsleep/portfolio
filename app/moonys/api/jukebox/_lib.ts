import { moonysDb } from "@/src/lib/moonys-db";

let indexesEnsured = false;

export async function ensureJukeboxTtlIndexes(): Promise<void> {
  if (indexesEnsured) return;
  indexesEnsured = true;
  const db = await moonysDb();
  await Promise.all([
    db
      .collection("moonys_jukebox_broadcasts")
      .createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 })
      .catch(() => undefined),
    db
      .collection("moonys_jukebox_effects")
      .createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 })
      .catch(() => undefined),
  ]);
}
