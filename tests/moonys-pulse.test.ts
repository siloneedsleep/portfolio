import assert from "node:assert/strict";
import { test } from "node:test";
import { discordMessageLink, epochSeconds, updatePercent } from "../lib/moonys/pulse.ts";

const guild = "1516046884609720350", channel = "1516046884609720351", message = "1516046884609720352";

test("pulse progress and links handle bounds and malformed data", () => {
  assert.equal(updatePercent(100, 200, 50), 0);
  assert.equal(updatePercent(100, 200, 150), 50);
  assert.equal(updatePercent(100, 200, 300), 100);
  assert.equal(updatePercent(100, 100, 150), null);
  assert.equal(updatePercent("bad", 200, 150), null);
  assert.equal(epochSeconds(null), null);
  assert.equal(epochSeconds("1700000000"), 1700000000);
  assert.equal(discordMessageLink(guild, channel, message), `https://discord.com/channels/${guild}/${channel}/${message}`);
  assert.equal(discordMessageLink(guild, "javascript:alert(1)", message), null);
  assert.equal(discordMessageLink(guild, 1516046884609720351, message), null);
});
