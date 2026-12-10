import { cookies, headers } from "next/headers";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { ObjectId } from "mongodb";
import {
  hashPassword,
  signSession,
  verifyPassword,
  verifySession,
  type Session,
} from "./auth";
import { mongoClient, moonysDb } from "./mongodb";
import {
  discordAvatarUrl,
  getConfiguredGuildId,
  resolveActiveGuildId,
  resolveDiscordRbacRole,
  upsertDiscordProfile,
  type DiscordGuildSummary,
  type DiscordProfileDoc,
  type MoonysRole,
} from "@/src/lib/moonys-db";
import { upsertDiscordUserCacheFromAuth } from "@/src/lib/discord-profiles";

const scrypt = promisify(scryptCallback);
export const MOONYS_SESSION_COOKIE = "moonys_session";
export const MOONYS_SESSION_DURATION = 7 * 86400;
const dummyHash = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;

export function sessionCookieOptions(maxAge = MOONYS_SESSION_DURATION) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: (isProd ? "none" : "lax") as "none" | "lax",
    secure: isProd,
    partitioned: isProd,
    path: "/",
    maxAge,
  };
}

async function hashSeedPassword(password: string): Promise<string> {
  if (password.length >= 12) return hashPassword(password);
  const salt = randomBytes(16);
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export function getSessionSecret(): string {
  const value = process.env.DASHBOARD_SESSION_SECRET;
  if (!value || Buffer.byteLength(value) < 32) {
    throw new Error("Thiếu DASHBOARD_SESSION_SECRET hợp lệ.");
  }
  return value;
}

export async function currentUser(): Promise<Session | null> {
  const cookieToken = (await cookies()).get(MOONYS_SESSION_COOKIE)?.value;
  let token = cookieToken || "";
  if (!token) {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-moonys-session")?.trim();
    const authHdr = hdrs.get("authorization") || "";
    if (forwarded) {
      token = forwarded;
    } else if (authHdr.toLowerCase().startsWith("bearer ")) {
      token = authHdr.slice(7).trim();
    }
  }
  if (!token) return null;
  const session = verifySession(token, getSessionSecret());
  if (!session) return null;

  if (session.uid.startsWith("discord:")) {
    const discordId = session.discordId || session.uid.slice("discord:".length);
    if (!discordId) return null;
    const db = await moonysDb();
    const doc = await db
      .collection<DiscordProfileDoc>("moonys_discord_profiles")
      .findOne({ _id: discordId });
    if (!doc) return null;
    if (doc.session_version && session.sid && doc.session_version !== session.sid) {
      return null;
    }
    return {
      ...session,
      discordId,
      displayName: doc.global_name || doc.username || session.username,
      avatar: doc.avatar ?? session.avatar ?? null,
    };
  }

  if (!ObjectId.isValid(session.uid)) return null;
  const user = await (await moonysDb())
    .collection("dashboard_users")
    .findOne({ _id: new ObjectId(session.uid) });
  if (
    !user ||
    !session.sid ||
    user.username !== session.username ||
    user.session_version !== session.sid
  ) {
    return null;
  }
  return session;
}

export async function login(
  username: string,
  password: string,
  identity: string,
): Promise<"ok" | "invalid" | "limited"> {
  const db = await moonysDb();
  const users = db.collection("dashboard_users");
  const attempts = db.collection<{ _id: string; count: number; expiresAt: Date }>(
    "dashboard_login_attempts",
  );
  await Promise.all([
    users.createIndex({ username: 1 }, { unique: true }),
    attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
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
  if (!user && username === "Admin" && (await users.countDocuments({}, { limit: 1 })) === 0) {
    const password_hash = await hashSeedPassword(initialPassword);
    try {
      await users.insertOne({
        username: "Admin",
        password_hash,
        role: "owner",
        created_at: now,
        session_version: "",
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
    user = await users.findOne({ username });
  }
  const passwordMatches = await verifyPassword(
    password,
    typeof user?.password_hash === "string" ? user.password_hash : dummyHash,
  );
  if (!user || !passwordMatches) return "invalid";
  const iat = Math.floor(Date.now() / 1000);
  const sid = randomBytes(24).toString("hex");
  const role = user.role === "owner" ? "owner" : "staff";
  const token = signSession(
    {
      uid: user._id.toString(),
      username: user.username,
      role,
      iat,
      exp: iat + MOONYS_SESSION_DURATION,
      sid,
      authMode: "legacy_admin",
    },
    getSessionSecret(),
  );
  const transaction = (await mongoClient()).startSession();
  try {
    const updated = await transaction.withTransaction(async () => {
      const result = await users.updateOne(
        { _id: user._id, password_hash: user.password_hash },
        { $set: { last_login_at: now, session_version: sid } },
        { session: transaction },
      );
      if (!result.matchedCount) return false;
      await db.collection("dashboard_audit_logs").insertOne(
        {
          actor: user.username,
          action: "auth.login",
          guild_id: null,
          target: user.username,
          created_at: now,
        },
        { session: transaction },
      );
      return true;
    });
    if (!updated) return "invalid";
  } finally {
    await transaction.endSession();
  }
  await attempts.deleteOne({ _id: key });
  (await cookies()).set(
    MOONYS_SESSION_COOKIE,
    token,
    sessionCookieOptions(MOONYS_SESSION_DURATION),
  );
  return "ok";
}

export async function loginWithDiscordIdentity(params: {
  discordId: string;
  username: string;
  globalName?: string | null;
  avatar?: string | null;
  guilds?: DiscordGuildSummary[];
  authMode: "discord_activity" | "discord_web";
}): Promise<{
  token: string;
  session: Session;
  role: MoonysRole;
  avatarUrl: string;
}> {
  const db = await moonysDb();
  const [role, activeGuild] = await Promise.all([
    resolveDiscordRbacRole({
      discordId: params.discordId,
      guilds: params.guilds ?? [],
      db,
    }),
    resolveActiveGuildId(null, db),
  ]);

  const configuredGuild = getConfiguredGuildId();
  const ownsOfficialGuild = (params.guilds ?? []).some(
    (g) => (g.id === configuredGuild || g.id === activeGuild) && g.owner === true,
  );

  const sid = randomBytes(24).toString("hex");
  const cleanUsername = (params.username || `discord_${params.discordId}`).slice(0, 64);
  const displayName = (params.globalName || cleanUsername).slice(0, 64);

  await Promise.all([
    upsertDiscordProfile(
      {
        discordId: params.discordId,
        username: cleanUsername,
        globalName: params.globalName ?? null,
        avatar: params.avatar ?? null,
        role,
        sessionVersion: sid,
      },
      db,
    ),
    upsertDiscordUserCacheFromAuth({
      guildId: activeGuild,
      userId: params.discordId,
      username: cleanUsername,
      globalName: params.globalName ?? null,
      displayName,
      avatarHashOrUrl: params.avatar ?? null,
      isGuildOwner: ownsOfficialGuild ? true : undefined,
      db,
    }),
  ]);

  if (role !== "MEMBER") {
    await db.collection("dashboard_audit_logs").insertOne({
      actor: displayName,
      action: `auth.${params.authMode}`,
      guild_id: null,
      target: params.discordId,
      role,
      created_at: new Date(),
    });
  }

  const iat = Math.floor(Date.now() / 1000);
  const session: Session = {
    uid: `discord:${params.discordId}`,
    username: cleanUsername,
    displayName,
    discordId: params.discordId,
    avatar: params.avatar ?? null,
    role,
    iat,
    exp: iat + MOONYS_SESSION_DURATION,
    sid,
    authMode: params.authMode,
  };
  const token = signSession(session, getSessionSecret());
  (await cookies()).set(
    MOONYS_SESSION_COOKIE,
    token,
    sessionCookieOptions(MOONYS_SESSION_DURATION),
  );

  return {
    token,
    session,
    role,
    avatarUrl: discordAvatarUrl(params.discordId, params.avatar),
  };
}

export async function logout(): Promise<void> {
  try {
    const session = await currentUser();
    if (session?.sid) {
      const db = await moonysDb();
      if (session.uid.startsWith("discord:")) {
        const discordId = session.discordId || session.uid.slice("discord:".length);
        await db
          .collection<DiscordProfileDoc>("moonys_discord_profiles")
          .updateOne(
            { _id: discordId, session_version: session.sid },
            { $set: { session_version: "" } },
          );
      } else if (ObjectId.isValid(session.uid)) {
        await db.collection("dashboard_users").updateOne(
          { _id: new ObjectId(session.uid), session_version: session.sid },
          { $set: { session_version: "" } },
        );
      }
    }
  } finally {
    const jar = await cookies();
    jar.set(MOONYS_SESSION_COOKIE, "", sessionCookieOptions(0));
    jar.set(MOONYS_SESSION_COOKIE, "", {
      ...sessionCookieOptions(0),
      path: "/moonys",
    });
  }
}
