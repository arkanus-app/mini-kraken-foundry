import assert from "node:assert/strict";
import test from "node:test";
import {
  FOUNDRY_ROLL_VISIBILITIES,
  isFoundryChatAttachmentPayload,
  isFoundryRollVisibility,
} from "@erpg/foundry-bridge-contract";

const attachment = (overrides = {}) => ({
  attachmentId: "attachment-1",
  name: "Mapa da cripta",
  url: "https://cdn.erpg.app/assets/map.webp",
  mediaType: "image",
  senderName: "Aria",
  senderPhoto: null,
  visibility: "public",
  timestamp: 1_800_000_000_000,
  ...overrides,
});

test("accepts the self visibility", () => {
  assert.ok(FOUNDRY_ROLL_VISIBILITIES.includes("self"));
  assert.equal(isFoundryRollVisibility("self"), true);
});

test("validates a chat attachment", () => {
  assert.equal(isFoundryChatAttachmentPayload(attachment()), true);
  assert.equal(isFoundryChatAttachmentPayload(attachment({ mediaType: "audio" })), true);
});

test("refuses unsafe or blind attachments", () => {
  assert.equal(isFoundryChatAttachmentPayload(attachment({ url: "http://cdn.erpg.app/a.png" })), false);
  assert.equal(isFoundryChatAttachmentPayload(attachment({ url: "javascript:alert(1)" })), false);
  assert.equal(isFoundryChatAttachmentPayload(attachment({ mediaType: "model" })), false);
  assert.equal(isFoundryChatAttachmentPayload(attachment({ visibility: "blind" })), false);
  assert.equal(isFoundryChatAttachmentPayload(attachment({ senderName: " " })), false);
});

import { isFoundryChatCardPayload } from "@erpg/foundry-bridge-contract";

const card = (overrides = {}) => ({
  cardId: "world-card:1",
  kind: "world-card",
  title: "A Cripta",
  summary: "Um lugar úmido.",
  imageUrl: "https://cdn.erpg.app/cover.webp",
  senderName: "Mestre",
  visibility: "public",
  timestamp: 1_800_000_000_000,
  ...overrides,
});

test("validates a chat card", () => {
  assert.equal(isFoundryChatCardPayload(card()), true);
  assert.equal(isFoundryChatCardPayload(card({ kind: "handout", visibility: "gm" })), true);
});

test("refuses unknown kinds, blind cards and unsafe images", () => {
  assert.equal(isFoundryChatCardPayload(card({ kind: "note" })), false);
  assert.equal(isFoundryChatCardPayload(card({ visibility: "blind" })), false);
  assert.equal(isFoundryChatCardPayload(card({ imageUrl: "data:image/png;base64,AAA" })), false);
  assert.equal(isFoundryChatCardPayload(card({ summary: "x".repeat(601) })), false);
});
