import assert from "node:assert/strict";
import test from "node:test";
import {
  SILO_SUB_MS_PER_MONTH,
  SILO_SUB_PRICE_PER_MONTH,
  computeSiloSubscriptionView,
  computeStackedExpiry,
  shouldSendExpiryReminder,
} from "../src/lib/silo-zone-subscription.ts";
import {
  buildDefaultPresenceEngineFromLegacy,
  extractSpotifyTrackId,
  projectLegacyFieldsFromEngine,
  resolveScheduledConfigId,
  sanitizePresenceEngine,
} from "../src/lib/presence-engine.ts";
import {
  computeEffectiveLiveState,
  computeStreamTierProgress,
  constantTimeMatch,
  decryptSiloSecret,
  deriveSiloAesKey,
  detectMaxBadgeCompletion,
  encryptSiloSecret,
  extractDiscordSnowflake,
  resolvePresenceImagePreviewUrl,
  signSiloAdminCookie,
  verifySiloAdminCookie,
} from "../src/lib/silo-zone-crypto.ts";

test("AES-256-GCM encrypt/decrypt works with hex64 key and passphrase", () => {
  const hexKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const passphrase = "my-super-secret-silo-passphrase";
  const sample = "mfa.fake_test_token_1234567890_không_lộ";

  assert.equal(deriveSiloAesKey(hexKey).length, 32);
  assert.equal(deriveSiloAesKey(passphrase).length, 32);

  const encHex = encryptSiloSecret(sample, hexKey);
  assert.match(encHex, /^v1:[0-9a-f]{24}:[0-9a-f]+$/);
  assert.equal(decryptSiloSecret(encHex, hexKey), sample);
  assert.throws(() => decryptSiloSecret(encHex, passphrase));

  const encPass = encryptSiloSecret(sample, passphrase);
  assert.equal(decryptSiloSecret(encPass, passphrase), sample);

  // Tamper ciphertext byte should fail auth tag verification
  const parts = encHex.split(":");
  const tamperedPayload =
    (parts[2][0] === "0" ? "1" : "0") + parts[2].slice(1);
  assert.throws(() =>
    decryptSiloSecret(`${parts[0]}:${parts[1]}:${tamperedPayload}`, hexKey),
  );
});

test("constantTimeMatch and admin cookie sign/verify", () => {
  assert.equal(constantTimeMatch("abc123", "abc123"), true);
  assert.equal(constantTimeMatch("abc123", "abc124"), false);
  assert.equal(constantTimeMatch("", "abc123"), false);

  const now = 1_750_000_000;
  const cookie = signSiloAdminCookie("pin-secret-xyz", now, 3600);
  assert.equal(verifySiloAdminCookie(cookie, "pin-secret-xyz", now + 10), true);
  assert.equal(verifySiloAdminCookie(cookie, "wrong-secret", now + 10), false);
  assert.equal(verifySiloAdminCookie(cookie, "pin-secret-xyz", now + 3601), false);
  assert.equal(verifySiloAdminCookie("invalid.cookie", "pin-secret-xyz", now), false);
});

test("stream tier progress, snowflake extraction, and presence image resolver", () => {
  const zero = computeStreamTierProgress(0);
  assert.equal(zero.currentTier, null);
  assert.equal(zero.nextTier?.tier, 1);
  assert.equal(zero.progressPercent, 0);

  const mid = computeStreamTierProgress(12.5);
  assert.equal(mid.currentTier?.tier, 2);
  assert.equal(mid.nextTier?.tier, 3);
  assert.equal(mid.hoursRemaining, 7.5);
  assert.equal(mid.progressPercent, 50);

  const max = computeStreamTierProgress(6000);
  assert.equal(max.currentTier?.tier, 10);
  assert.equal(max.nextTier, null);
  assert.equal(max.progressPercent, 100);

  assert.equal(
    extractDiscordSnowflake("https://discord.com/channels/1516046884609720350/1516046884609720359"),
    "1516046884609720359",
  );
  assert.equal(extractDiscordSnowflake("  914831312295165982  "), "914831312295165982");

  assert.equal(
    resolvePresenceImagePreviewUrl("https://example.com/cover.png"),
    "https://example.com/cover.png",
  );
  assert.equal(
    resolvePresenceImagePreviewUrl("mp:external/abc/https/example.com/x.png"),
    "https://media.discordapp.net/external/abc/https/example.com/x.png",
  );
  assert.equal(
    resolvePresenceImagePreviewUrl("my_asset_key", "123456789012345678"),
    "https://cdn.discordapp.com/app-assets/123456789012345678/my_asset_key.png",
  );
});

test("effective live state flips to offline when heartbeat exceeds 45s", () => {
  const nowMs = 1_750_000_000_000;
  const fresh = computeEffectiveLiveState({
    isOnline: true,
    streamActive: true,
    viewers: 2,
    lastHeartbeatAt: new Date(nowMs - 15_000),
    nowMs,
  });
  assert.equal(fresh.liveState, "live");
  assert.equal(fresh.isOnline, true);

  const paused = computeEffectiveLiveState({
    isOnline: true,
    streamActive: true,
    viewers: 0,
    lastHeartbeatAt: new Date(nowMs - 20_000),
    nowMs,
  });
  assert.equal(paused.liveState, "paused");

  const stale = computeEffectiveLiveState({
    isOnline: true,
    streamActive: true,
    viewers: 3,
    lastHeartbeatAt: new Date(nowMs - 46_000),
    nowMs,
  });
  assert.equal(stale.liveState, "offline");
  assert.equal(stale.isOnline, false);
  assert.equal(stale.streamActive, false);
  assert.equal(stale.viewers, 0);
});

test("silo zone subscription stacking, owner bypass, and 3-day reminder logic", () => {
  const nowMs = 1_800_000_000_000;
  assert.equal(SILO_SUB_PRICE_PER_MONTH, 20_000_000);

  const exp1 = computeStackedExpiry(null, 1, nowMs);
  assert.equal(exp1.getTime(), nowMs + SILO_SUB_MS_PER_MONTH);

  const exp3 = computeStackedExpiry(exp1, 2, nowMs + 60_000);
  assert.equal(exp3.getTime(), nowMs + 3 * SILO_SUB_MS_PER_MONTH);

  const past = new Date(nowMs - 5 * 86_400_000);
  const expFresh = computeStackedExpiry(past, 1, nowMs);
  assert.equal(expFresh.getTime(), nowMs + SILO_SUB_MS_PER_MONTH);

  const ownerView = computeSiloSubscriptionView(null, "914831312295165982", nowMs);
  assert.equal(ownerView.has_access, true);
  assert.equal(ownerView.is_owner, true);

  const guestView = computeSiloSubscriptionView(null, "123456789012345678", nowMs);
  assert.equal(guestView.has_access, false);
  assert.equal(guestView.is_owner, false);

  const expIn2Days = new Date(nowMs + 2 * 86_400_000);
  assert.equal(
    shouldSendExpiryReminder({ expires_at: expIn2Days, reminded_for_expires_at: null }, nowMs),
    true,
  );
  assert.equal(
    shouldSendExpiryReminder(
      { expires_at: expIn2Days, reminded_for_expires_at: expIn2Days },
      nowMs,
    ),
    false,
  );
  const expIn5Days = new Date(nowMs + 5 * 86_400_000);
  assert.equal(
    shouldSendExpiryReminder({ expires_at: expIn5Days, reminded_for_expires_at: null }, nowMs),
    false,
  );
});

test("detectMaxBadgeCompletion triggers on 5000h or Tier 10 profile badge", () => {
  assert.deepEqual(
    detectMaxBadgeCompletion({ totalStreamHours: 4999.9, totalGameHours: 100 }),
    { streamMaxed: false, gameMaxed: false },
  );
  assert.deepEqual(
    detectMaxBadgeCompletion({ totalStreamHours: 5000, totalGameHours: 0 }),
    { streamMaxed: true, gameMaxed: false },
  );
  assert.deepEqual(
    detectMaxBadgeCompletion({ totalStreamHours: 0, totalGameHours: 5000 }),
    { streamMaxed: false, gameMaxed: true },
  );
  assert.deepEqual(
    detectMaxBadgeCompletion({
      totalStreamHours: 10,
      totalGameHours: 10,
      profileBadges: [
        { id: "stream_badge_10", description: "Phenomenon" },
        { id: "game_playtime_10", description: "Bất diệt" },
      ],
    }),
    { streamMaxed: true, gameMaxed: true },
  );
});

test("AutoPresence engine sanitization, Spotify parser, schedule wrap-around & legacy projection", () => {
  assert.equal(
    extractSpotifyTrackId("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc"),
    "4cOdK2wGLETKBW3PvgPWqT",
  );
  assert.equal(extractSpotifyTrackId("spotify:track:4cOdK2wGLETKBW3PvgPWqT"), "4cOdK2wGLETKBW3PvgPWqT");

  const base = buildDefaultPresenceEngineFromLegacy({
    presence_enabled: true,
    presence_status: "dnd",
    presence_type: 0,
    presence_name: "Moonys Hub",
    presence_details: "AutoPresence",
    presence_state: "24/7",
    presence_large_image: "",
    presence_small_image: "",
    presence_application_id: "",
    presence_stream_url: "",
    presence_start_offset_seconds: 0,
    presence_buttons: [],
  });
  assert.equal(base.rich_mode, "static");
  assert.equal(base.rich_slots.length, 1);

  const sanitized = sanitizePresenceEngine(
    {
      ...base,
      rich_mode: "schedule",
      rich_rotation_seconds: 5, // clamped to 15
      rich_schedule: {
        repeat: "daily",
        timezone: "Asia/Ho_Chi_Minh",
        daily_slots: [
          { id: "a", time: "22:00", config_id: "night" },
          { id: "b", time: "08:00", config_id: "morning" },
        ],
        weekly_slots: {},
      },
    },
    base,
  );
  assert.equal(sanitized.rich_rotation_seconds, 15);
  assert.equal(
    resolveScheduledConfigId(sanitized.rich_schedule, new Date("2026-06-01T02:30:00Z")),
    "morning",
  );
  assert.equal(
    resolveScheduledConfigId(sanitized.rich_schedule, new Date("2026-05-31T20:00:00Z")),
    "night",
  );

  const projected = projectLegacyFieldsFromEngine(base);
  assert.equal(projected.presence_enabled, true);
  assert.equal(projected.presence_name, "Moonys Hub");
});
