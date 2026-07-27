import assert from "node:assert/strict";
import test from "node:test";
import {
  createBridgeEnvelope,
  FOUNDRY_BRIDGE_VERSION,
  isBridgeEnvelope,
  isFoundryImportManifest,
} from "@erpg/foundry-bridge-contract";

test("creates and validates a v1 envelope", () => {
  const envelope = createBridgeEnvelope({
    type: "bridge.ready",
    instanceId: "instance",
    nonce: "0123456789abcdef0123456789abcdef",
    requestId: "request",
    payload: {},
  });
  assert.equal(envelope.version, FOUNDRY_BRIDGE_VERSION);
  assert.equal(isBridgeEnvelope(envelope), true);
});

test("rejects oversized import files", () => {
  assert.equal(
    isFoundryImportManifest({
      kind: "image",
      sourceId: "asset",
      title: "Asset",
      files: [
        {
          id: "file",
          name: "asset.png",
          mime: "image/png",
          byteLength: 60 * 1024 * 1024,
          sha256: "a".repeat(64),
        },
      ],
    }),
    false,
  );
});

test("rejects envelopes with an incompatible version or weak nonce", () => {
  assert.equal(
    isBridgeEnvelope({
      version: 2,
      type: "bridge.ready",
      instanceId: "instance",
      nonce: "0123456789abcdef",
      requestId: "request",
      payload: {},
    }),
    false,
  );
  assert.equal(
    isBridgeEnvelope({
      version: 1,
      type: "bridge.ready",
      instanceId: "instance",
      nonce: "short",
      requestId: "request",
      payload: {},
    }),
    false,
  );
});

test("rejects malformed checksums and empty titles", () => {
  assert.equal(
    isFoundryImportManifest({
      kind: "pdf",
      sourceId: "asset",
      title: "",
      files: [
        {
          id: "file",
          name: "asset.pdf",
          mime: "application/pdf",
          byteLength: 10,
          sha256: "not-a-checksum",
        },
      ],
    }),
    false,
  );
});
