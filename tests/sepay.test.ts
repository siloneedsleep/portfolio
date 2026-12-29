import assert from "node:assert/strict";
import test from "node:test";
import {
  extractDonationCode,
  parseTransferAmount,
  verifySepayApiKey,
} from "../lib/moonys/sepay-utils.ts";

test("verifySepayApiKey accepts valid Apikey header and rejects bad/missing ones", () => {
  assert.equal(verifySepayApiKey("Apikey my-secret-key-123", "my-secret-key-123"), true);
  assert.equal(verifySepayApiKey("apikey   my-secret-key-123  ", "my-secret-key-123"), true);
  assert.equal(verifySepayApiKey("Bearer my-secret-key-123", "my-secret-key-123"), false);
  assert.equal(verifySepayApiKey("Apikey wrong-key", "my-secret-key-123"), false);
  assert.equal(verifySepayApiKey(null, "my-secret-key-123"), false);
  assert.equal(verifySepayApiKey("Apikey my-secret-key-123", ""), false);
});

test("extractDonationCode finds MDNT code in raw bank descriptions", () => {
  assert.equal(
    extractDonationCode({ content: "MBVCB.992381.MDNT7K4P2A.CT tu 0123456" }),
    "MDNT7K4P2A"
  );
  assert.equal(
    extractDonationCode({ code: "mdnt2a9x4q", content: "unrelated" }),
    "MDNT2A9X4Q"
  );
  assert.equal(
    extractDonationCode({ content: "chuyen khoan mdnt-8b3c5d cam on" }),
    "MDNT8B3C5D"
  );
  assert.equal(
    extractDonationCode({ content: "chuyen tien an trua" }),
    null
  );
});

test("parseTransferAmount normalizes numbers and formatted strings", () => {
  assert.equal(parseTransferAmount(50000), 50000);
  assert.equal(parseTransferAmount("50000"), 50000);
  assert.equal(parseTransferAmount("50,000"), 50000);
  assert.equal(parseTransferAmount(0), 0);
  assert.equal(parseTransferAmount(-5000), 0);
  assert.equal(parseTransferAmount(undefined), 0);
});
