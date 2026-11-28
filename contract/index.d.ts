export const FOUNDRY_BRIDGE_VERSION: 1;
export const FOUNDRY_BRIDGE_INIT_TYPE: "mini-kraken:bridge-init";
export const FOUNDRY_BRIDGE_MAX_FILE_BYTES: number;
export const FOUNDRY_BRIDGE_CHUNK_BYTES: number;

export type FoundryImportKind =
  | "handout"
  | "world-entry"
  | "image"
  | "pdf"
  | "video"
  | "audio-track"
  | "audio-effect"
  | "token"
  | "model";

/** `self` since 1.0.6: only the Foundry user who rolled. */
export type FoundryRollVisibility = "public" | "gm" | "blind" | "self";

export interface BridgeEnvelopeV1<T = unknown> {
  version: 1;
  type: string;
  instanceId: string;
  nonce: string;
  requestId: string;
  payload: T;
}

export interface FoundryBridgeInitMessage {
  type: "mini-kraken:bridge-init";
  version: 1;
  instanceId: string;
  nonce: string;
}

export interface FoundryBridgeCapabilities {
  canImport: boolean;
  canPublishChat: boolean;
  /** Since 1.0.6; older modules omit it. */
  canPublishAttachments?: boolean;
  /** Since 1.0.7; older modules omit it. */
  canPublishCards?: boolean;
  defaultRollVisibility: FoundryRollVisibility;
  foundryVersion: string;
  isGm: boolean;
  maxFileBytes: number;
  moduleVersion: string;
  supportedImportKinds: FoundryImportKind[];
  supportedRollVisibilities: FoundryRollVisibility[];
}

export interface FoundryBridgeFileMetadata {
  id: string;
  name: string;
  mime: string;
  byteLength: number;
  sha256: string;
  role?: string;
  pageIndex?: number;
  variantId?: string;
}

export interface FoundryImportManifest {
  kind: FoundryImportKind;
  sourceId: string;
  sourceRevision?: string | number | null;
  title: string;
  category?: string | null;
  publicHtml?: string | null;
  privateNotes?: string | null;
  files: FoundryBridgeFileMetadata[];
}

export interface FoundryImportStartPayload {
  manifest: FoundryImportManifest;
}

export interface FoundryImportChunkPayload {
  fileId: string;
  offset: number;
  chunk: ArrayBuffer;
}

export interface FoundryImportCommitPayload {
  manifest: FoundryImportManifest;
}

export interface FoundryRollPayload {
  rollId: string;
  sheetId: string;
  characterName: string;
  characterPhoto?: string | null;
  sourceLabel?: string | null;
  formula: string;
  resolvedFormula: string;
  result: number;
  output: string;
  visibility: FoundryRollVisibility;
  timestamp: number;
}

export interface FoundryOperationResult {
  ok: boolean;
  message?: string;
  documentIds?: string[];
  paths?: string[];
}

export const FOUNDRY_IMPORT_KINDS: readonly FoundryImportKind[];
export const FOUNDRY_ROLL_VISIBILITIES: readonly FoundryRollVisibility[];

export function createBridgeEnvelope<T>(input: {
  instanceId: string;
  nonce: string;
  payload: T;
  requestId: string;
  type: string;
}): BridgeEnvelopeV1<T>;

export function isBridgeEnvelope(value: unknown): value is BridgeEnvelopeV1;
export function isFoundryBridgeInitMessage(value: unknown): value is FoundryBridgeInitMessage;
export function isFoundryImportKind(value: unknown): value is FoundryImportKind;
export function isFoundryRollVisibility(value: unknown): value is FoundryRollVisibility;
export function isSafeBridgeFileMetadata(value: unknown): value is FoundryBridgeFileMetadata;
export function isFoundryImportManifest(value: unknown): value is FoundryImportManifest;

/** Ping (no data) from the embed frame once it listens for the init message. Since 1.0.4. */
export const FOUNDRY_BRIDGE_FRAME_READY_TYPE: "mini-kraken:bridge-frame-ready";

export type FoundryChatAttachmentMedia = "image" | "video" | "audio";
export const FOUNDRY_CHAT_ATTACHMENT_MEDIA: readonly FoundryChatAttachmentMedia[];

/** `chat.attachment` (since 1.0.6): a campaign attachment shown in the Foundry chat. */
export interface FoundryChatAttachmentPayload {
  attachmentId: string;
  name: string;
  /** https only; the file stays on the ERPG CDN. */
  url: string;
  mediaType: FoundryChatAttachmentMedia;
  senderName: string;
  senderPhoto?: string | null;
  visibility: Exclude<FoundryRollVisibility, "blind">;
  timestamp: number;
}

export function isFoundryChatAttachmentPayload(
  value: unknown,
): value is FoundryChatAttachmentPayload;

export type FoundryChatCardKind = "world-card" | "handout" | "resource-card";
export const FOUNDRY_CHAT_CARD_KINDS: readonly FoundryChatCardKind[];

/**
 * `chat.card` (since 1.0.7): a world card, a handout shown at the table or a library card sent to
 * the campaign chat, as a card in the Foundry chat (text and an https image; no private notes).
 */
export interface FoundryChatCardPayload {
  cardId: string;
  kind: FoundryChatCardKind;
  title: string;
  subtitle?: string | null;
  /** Plain text, at most 600 characters. */
  summary?: string | null;
  imageUrl?: string | null;
  senderName: string;
  senderPhoto?: string | null;
  visibility: Exclude<FoundryRollVisibility, "blind">;
  timestamp: number;
}

export function isFoundryChatCardPayload(value: unknown): value is FoundryChatCardPayload;
