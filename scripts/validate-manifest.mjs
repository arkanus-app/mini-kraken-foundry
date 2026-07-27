import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(
  await readFile(new URL("../module.json", import.meta.url), "utf8"),
);

assert.equal(manifest.id, "mini-kraken");
assert.equal(manifest.compatibility?.minimum, "14");
assert.equal(manifest.compatibility?.verified, "14");
assert.equal(manifest.compatibility?.maximum, "14");
assert.equal(manifest.persistentStorage, true);
assert.deepEqual(manifest.esmodules, ["dist/mini-kraken.js"]);
assert.ok(manifest.styles?.includes("styles/mini-kraken.css"));
assert.deepEqual(
  manifest.languages?.map(({ lang }) => lang).sort(),
  ["en", "pt-BR"],
);
assert.match(manifest.manifest, /^https:\/\//);
assert.match(manifest.download, /^https:\/\//);

console.log("module.json is valid for Mini Kraken v14");
