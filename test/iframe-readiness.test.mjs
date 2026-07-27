import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const result = await build({
  entryPoints: ["src/iframe-readiness.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const source = result.outputFiles[0].text;
const { isIframeReadyForBridge } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);

const targetOrigin = "https://erpg.app";

test("does not connect while the iframe still exposes the Foundry origin", () => {
  const iframe = {
    src: `${targetOrigin}/embed/foundry/characters?embedded_client=foundry`,
    contentWindow: { location: { origin: "http://140.238.187.46:30000" } },
  };

  assert.equal(isIframeReadyForBridge(iframe, targetOrigin), false);
});

test("connects after access to the cross-origin iframe location is denied", () => {
  const contentWindow = {};
  Object.defineProperty(contentWindow, "location", {
    get() {
      throw new DOMException("Blocked a frame with origin from accessing a cross-origin frame.");
    },
  });
  const iframe = {
    src: `${targetOrigin}/embed/foundry/characters?embedded_client=foundry`,
    contentWindow,
  };

  assert.equal(isIframeReadyForBridge(iframe, targetOrigin), true);
});

test("rejects a cross-origin frame whose declared src is not Mini Kraken", () => {
  const contentWindow = {};
  Object.defineProperty(contentWindow, "location", {
    get() {
      throw new DOMException("Cross-origin frame.");
    },
  });
  const iframe = {
    src: "https://example.com/embed/foundry/characters",
    contentWindow,
  };

  assert.equal(isIframeReadyForBridge(iframe, targetOrigin), false);
});
