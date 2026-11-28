export const FOUNDRY_BRIDGE_VERSION = 1;
export const FOUNDRY_BRIDGE_INIT_TYPE = "mini-kraken:bridge-init";
export const FOUNDRY_BRIDGE_MAX_FILE_BYTES = 50 * 1024 * 1024;
export const FOUNDRY_BRIDGE_CHUNK_BYTES = 1024 * 1024;

export const FOUNDRY_IMPORT_KINDS = Object.freeze([
  "handout",
  "world-entry",
  "image",
  "pdf",
  "video",
  "audio-track",
  "audio-effect",
  "token",
  "model",
]);

// "self" since 1.0.6: only the Foundry user who rolled sees it.
export const FOUNDRY_ROLL_VISIBILITIES = Object.freeze(["public", "gm", "blind", "self"]);

const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

export const createBridgeEnvelope = ({
  instanceId,
  nonce,
  payload,
  requestId,
  type,
}) => ({
  version: FOUNDRY_BRIDGE_VERSION,
  type,
  instanceId,
  nonce,
  requestId,
  payload,
});

export const isBridgeEnvelope = (value) =>
  isRecord(value) &&
  value.version === FOUNDRY_BRIDGE_VERSION &&
  typeof value.type === "string" &&
  value.type.length > 0 &&
  typeof value.instanceId === "string" &&
  value.instanceId.length > 0 &&
  typeof value.nonce === "string" &&
  value.nonce.length >= 16 &&
  typeof value.requestId === "string" &&
  value.requestId.length > 0 &&
  "payload" in value;

export const isFoundryBridgeInitMessage = (value) =>
  isRecord(value) &&
  value.type === FOUNDRY_BRIDGE_INIT_TYPE &&
  value.version === FOUNDRY_BRIDGE_VERSION &&
  typeof value.instanceId === "string" &&
  value.instanceId.length > 0 &&
  typeof value.nonce === "string" &&
  value.nonce.length >= 16;

export const isFoundryImportKind = (value) =>
  typeof value === "string" && FOUNDRY_IMPORT_KINDS.includes(value);

export const isFoundryRollVisibility = (value) =>
  typeof value === "string" && FOUNDRY_ROLL_VISIBILITIES.includes(value);

export const isSafeBridgeFileMetadata = (value) =>
  isRecord(value) &&
  typeof value.id === "string" &&
  value.id.length > 0 &&
  typeof value.name === "string" &&
  value.name.length > 0 &&
  value.name.length <= 240 &&
  typeof value.mime === "string" &&
  value.mime.length > 0 &&
  Number.isSafeInteger(value.byteLength) &&
  value.byteLength >= 0 &&
  value.byteLength <= FOUNDRY_BRIDGE_MAX_FILE_BYTES &&
  typeof value.sha256 === "string" &&
  /^[a-f0-9]{64}$/i.test(value.sha256);

export const isFoundryImportManifest = (value) =>
  isRecord(value) &&
  typeof value.sourceId === "string" &&
  value.sourceId.length > 0 &&
  typeof value.title === "string" &&
  value.title.trim().length > 0 &&
  isFoundryImportKind(value.kind) &&
  Array.isArray(value.files) &&
  value.files.every(isSafeBridgeFileMetadata);

// Frames ping their parent once their listener exists; the parent then sends its init message.
// The frame's `load` event can fire before that, so pairing only on `load` loses the init.
export const FOUNDRY_BRIDGE_FRAME_READY_TYPE = "mini-kraken:bridge-frame-ready";

// Campaign attachments shown in the Foundry chat (since 1.0.6).
export const FOUNDRY_CHAT_ATTACHMENT_MEDIA = Object.freeze(["image", "video", "audio"]);

const isHttpsUrl = (value) => {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

export const isFoundryChatAttachmentPayload = (value) =>
  isRecord(value) &&
  typeof value.attachmentId === "string" &&
  value.attachmentId.length > 0 &&
  value.attachmentId.length <= 128 &&
  typeof value.name === "string" &&
  value.name.length <= 240 &&
  isHttpsUrl(value.url) &&
  FOUNDRY_CHAT_ATTACHMENT_MEDIA.includes(value.mediaType) &&
  typeof value.senderName === "string" &&
  value.senderName.trim().length > 0 &&
  value.senderName.length <= 200 &&
  (value.senderPhoto === undefined || value.senderPhoto === null || isHttpsUrl(value.senderPhoto)) &&
  isFoundryRollVisibility(value.visibility) &&
  value.visibility !== "blind" &&
  Number.isFinite(value.timestamp);

// Other campaign chat entries shown in the Foundry chat (since 1.0.7).
export const FOUNDRY_CHAT_CARD_KINDS = Object.freeze(["world-card", "handout", "resource-card"]);

const isOptionalText = (value, max) =>
  value === undefined || value === null || (typeof value === "string" && value.length <= max);

export const isFoundryChatCardPayload = (value) =>
  isRecord(value) &&
  typeof value.cardId === "string" &&
  value.cardId.length > 0 &&
  value.cardId.length <= 160 &&
  FOUNDRY_CHAT_CARD_KINDS.includes(value.kind) &&
  typeof value.title === "string" &&
  value.title.trim().length > 0 &&
  value.title.length <= 240 &&
  isOptionalText(value.subtitle, 120) &&
  isOptionalText(value.summary, 600) &&
  (value.imageUrl === undefined || value.imageUrl === null || isHttpsUrl(value.imageUrl)) &&
  typeof value.senderName === "string" &&
  value.senderName.trim().length > 0 &&
  value.senderName.length <= 200 &&
  (value.senderPhoto === undefined || value.senderPhoto === null || isHttpsUrl(value.senderPhoto)) &&
  isFoundryRollVisibility(value.visibility) &&
  value.visibility !== "blind" &&
  Number.isFinite(value.timestamp);
