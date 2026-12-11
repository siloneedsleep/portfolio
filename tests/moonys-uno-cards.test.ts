import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const UNO_CARDS_DIR = path.join(process.cwd(), "public", "cards", "uno");
const COLORS = ["red", "blue", "green", "yellow"] as const;
const VALUES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "draw2"] as const;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test("complete 55-card open-source UNO PNG deck exists and is valid in public/cards/uno", () => {
  const expected = new Set<string>(["wild.png", "wild_draw4.png", "back.png"]);
  for (const color of COLORS) {
    for (const value of VALUES) {
      expected.add(`${color}_${value}.png`);
    }
  }
  assert.equal(expected.size, 55);

  const actualFiles = fs.readdirSync(UNO_CARDS_DIR);
  assert.equal(actualFiles.length, 55, `Expected 55 card files, got ${actualFiles.length}`);

  for (const fileName of expected) {
    assert.ok(actualFiles.includes(fileName), `Missing UNO PNG asset: ${fileName}`);
    const fullPath = path.join(UNO_CARDS_DIR, fileName);
    const bytes = fs.readFileSync(fullPath);
    assert.ok(bytes.byteLength > 200, `UNO card ${fileName} unexpectedly small (${bytes.byteLength} bytes)`);
    assert.equal(
      bytes.subarray(0, 8).equals(PNG_MAGIC),
      true,
      `UNO card ${fileName} is not a valid PNG image`,
    );
  }
});
