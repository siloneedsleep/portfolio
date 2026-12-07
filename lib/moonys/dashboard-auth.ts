import { cookies } from "next/headers";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { ObjectId } from "mongodb";
import { hashPassword, signSession, verifyPassword, verifySession, type Session } from "./auth";
import { mongoClient, moonysDb } from "./mongodb";

const scrypt = promisify(scryptCallback);
const cookieName = "moonys_session";
const duration = 7 * 86400;
const dummyHash = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;

function sessionCookieOptions(maxAge: number) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: (isProd ? "none" : "lax") as "none" | "lax",
    secure: isProd,
    path: "/moonys",
    maxAge,
  };
}

async function hashSeedPassword(password: string): Promise<string> {
  if (password.length >= 12) return hashPassword(password);
  const salt = randomBytes(16);
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

function secret(): string {
  const value = process.env.DASHBOARD_SESSION_SECRET;
  if (!value || Buffer.byteLength(value) < 32) throw new Error("Thiếu DASHBOARD_SESSION_SECRET hợp lệ.");
  return value;
}

export async function currentUser(): Promise<Session | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = verifySession(token, secret());
  if (!session || !ObjectId.isValid(session.uid)) return null;
  const user = await (await moonysDb()).collection("dashboard_users").findOne({ _id: new ObjectId(session.uid) });
  if (!user || !session.sid || user.username !== session.username || user.role !== session.role || user.session_version !== session.sid) return null;
  return session;
}

export async function login(username: string, password: string, identity: string): Promise<"ok" | "invalid" | "limited"> {
  const db = await moonysDb();
  const users = db.collection("dashboard_users");
  const attempts = db.collection<{ _id: string; count: number; expiresAt: Date }>("dashboard_login_attempts");
  await Promise.all([users.createIndex({ username: 1 }, { unique: true }), attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })]);
  const now = new Date();
  const key = `${identity.slice(0, 100)}:${username.toLowerCase().slice(0, 64)}`;
  const window = new Date(now.getTime() + 15 * 60_000);
  await attempts.deleteOne({ _id: key, expiresAt: { $lte: now } });
  const attempt = await attempts.findOneAndUpdate(
    { _id: key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: window } },
    { upsert: true, returnDocument: "after" },
  );
  if (!attempt || attempt.count > 5) return "limited";
  let user = await users.findOne({ username });
  const initialPassword = process.env.DASHBOARD_INITIAL_ADMIN_PASSWORD || "moonys1234";
  if (!user && username === "Admin" && await users.countDocuments({}, { limit: 1 }) === 0) {
    const password_hash = await hashSeedPassword(initialPassword);
    try { await users.insertOne({ username: "Admin", password_hash, role: "owner", created_at: now, session_version: "" }); }
    catch (error) { if ((error as { code?: number }).code !== 11000) throw error; }
    user = await users.findOne({ username });
  }
  const passwordMatches = await verifyPassword(password, typeof user?.password_hash === "string" ? user.password_hash : dummyHash);
  if (!user || !passwordMatches) return "invalid";
  const iat = Math.floor(Date.now() / 1000);
  const sid = randomBytes(24).toString("hex");
  const token = signSession({ uid: user._id.toString(), username: user.username, role: user.role, iat, exp: iat + duration, sid }, secret());
  const transaction = (await mongoClient()).startSession();
  try {
    const updated = await transaction.withTransaction(async () => {
      const result = await users.updateOne({ _id: user._id, password_hash: user.password_hash }, { $set: { last_login_at: now, session_version: sid } }, { session: transaction });
      if (!result.matchedCount) return false;
      await db.collection("dashboard_audit_logs").insertOne({ actor: user.username, action: "auth.login", guild_id: null, target: user.username, created_at: now }, { session: transaction });
      return true;
    });
    if (!updated) return "invalid";
  } finally { await transaction.endSession(); }
  await attempts.deleteOne({ _id: key });
  (await cookies()).set(cookieName, token, sessionCookieOptions(duration));
  return "ok";
}

export async function loginWithDiscord(
  discordId: string,
  discordUsername: string,
): Promise<"ok" | "forbidden"> {
  const ownerId = (process.env.MOONYS_OWNER_ID || "914831312295165982").trim();
  const db = await moonysDb();
  const users = db.collection("dashboard_users");
  await users.createIndex({ username: 1 }, { unique: true });

  const isOwner = discordId === ownerId;
  let existing = await users.findOne({ discord_id: discordId });
  if (!existing && !isOwner) {
    return "forbidden";
  }

  const now = new Date();
  const sid = randomBytes(24).toString("hex");
  const cleanName = (discordUsername || `discord_${discordId}`).slice(0, 64);

  if (!existing) {
    const adminDoc = await users.findOne({ username: "Admin" });
    if (adminDoc) {
      await users.updateOne(
        { _id: adminDoc._id },
        {
          $set: {
            discord_id: discordId,
            discord_username: cleanName,
            role: "owner",
            last_login_at: now,
            session_version: sid,
          },
        },
      );
      existing = await users.findOne({ _id: adminDoc._id });
    } else {
      const randomPassHash = await hashSeedPassword(randomBytes(24).toString("hex"));
      const inserted = await users.insertOne({
        username: cleanName,
        discord_id: discordId,
        discord_username: cleanName,
        password_hash: randomPassHash,
        role: "owner",
        created_at: now,
        last_login_at: now,
        session_version: sid,
      });
      existing = await users.findOne({ _id: inserted.insertedId });
    }
  } else {
    const nextRole = isOwner ? "owner" : (existing.role === "owner" ? "owner" : "staff");
    await users.updateOne(
      { _id: existing._id },
      {
        $set: {
          discord_username: cleanName,
          role: nextRole,
          last_login_at: now,
          session_version: sid,
        },
      },
    );
    existing = await users.findOne({ _id: existing._id });
  }

  if (!existing) return "forbidden";
  const role: "owner" | "staff" = existing.role === "owner" ? "owner" : "staff";
  const iat = Math.floor(Date.now() / 1000);
  const token = signSession(
    {
      uid: existing._id.toString(),
      username: String(existing.username),
      role,
      iat,
      exp: iat + duration,
      sid,
    },
    secret(),
  );
  await db.collection("dashboard_audit_logs").insertOne({
    actor: String(existing.username),
    action: "auth.discord_login",
    guild_id: null,
    target: discordId,
    created_at: now,
  });
  (await cookies()).set(cookieName, token, sessionCookieOptions(duration));
  return "ok";
}

export async function logout(): Promise<void> {
  try {
    const session = await currentUser();
    if (session?.sid) {
      await (await moonysDb()).collection("dashboard_users").updateOne(
        { _id: new ObjectId(session.uid), session_version: session.sid },
        { $set: { session_version: "" } },
      );
    }
  } finally {
    (await cookies()).set(cookieName, "", sessionCookieOptions(0));
  }
}
