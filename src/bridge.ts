import {
  createBridgeEnvelope,
  FOUNDRY_BRIDGE_FRAME_READY_TYPE,
  FOUNDRY_BRIDGE_INIT_TYPE,
  FOUNDRY_BRIDGE_MAX_FILE_BYTES,
  FOUNDRY_BRIDGE_VERSION,
  FOUNDRY_IMPORT_KINDS,
  FOUNDRY_ROLL_VISIBILITIES,
  isBridgeEnvelope,
  isFoundryChatAttachmentPayload,
  isFoundryChatCardPayload,
  isFoundryImportManifest,
  isFoundryRollVisibility,
  type BridgeEnvelopeV1,
  type FoundryBridgeCapabilities,
  type FoundryImportChunkPayload,
  type FoundryImportCommitPayload,
  type FoundryImportStartPayload,
  type FoundryOperationResult,
  type FoundryRollPayload,
} from "@erpg/foundry-bridge-contract";
import { getConfiguredErpgOrigin, MODULE_ID, SETTINGS } from "./constants";
import { publishFoundryAttachment, publishFoundryCard, publishFoundryRoll } from "./chat";
import { isIframeReadyForBridge } from "./iframe-readiness";
import { importFoundryMaterial, type ReceivedBridgeFile } from "./imports";
import { assertSafeImportFile } from "./security";

interface PendingFile {
  metadata: FoundryImportStartPayload["manifest"]["files"][number];
  bytes: Uint8Array;
  receivedBytes: number;
}

interface PendingImport {
  manifest: FoundryImportStartPayload["manifest"];
  files: Map<string, PendingFile>;
}

const randomHex = (bytes = 16) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");

const randomUuid = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20,
  )}-${hex.slice(20)}`;
};

const sha256 = async (bytes: Uint8Array) => {
  const digest = await crypto.subtle.digest("SHA-256", bytes.buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
};

const toErrorMessage = (error: unknown) =>
  error instanceof Error && error.message.trim() ? error.message : "Mini Kraken operation failed.";

export class FoundryBridgeSession {
  readonly instanceId = randomUuid();
  readonly nonce = randomHex();

  private port: MessagePort | null = null;
  private pendingImports = new Map<string, PendingImport>();
  private inFlightRolls = new Set<string>();
  private completedRequests = new Map<
    string,
    {
      completedAt: number;
      type:
        | "import.completed"
        | "roll.completed"
        | "chat.attachment.completed"
        | "chat.card.completed";
      payload: FoundryOperationResult;
    }
  >();
  private disposed = false;
  private iframe: HTMLIFrameElement | null = null;
  private iframeLoadListener: (() => void) | null = null;
  private frameReadyListener: ((event: MessageEvent) => void) | null = null;
  private paired = false;

  attach(iframe: HTMLIFrameElement) {
    this.disposePort();
    this.detachIframeLoadListener();
    this.detachFrameReadyListener();
    this.disposed = false;
    this.iframe = iframe;
    const targetOrigin = getConfiguredErpgOrigin();
    let connected = false;

    const connect = () => {
      const targetWindow = iframe.contentWindow;
      if (
        connected ||
        this.disposed ||
        this.iframe !== iframe ||
        !targetWindow ||
        !isIframeReadyForBridge(iframe, targetOrigin)
      ) {
        return;
      }
      connected = true;
      this.detachIframeLoadListener();
      iframe.closest("[data-mini-kraken-shell]")?.setAttribute("data-ready", "true");
      const channel = new MessageChannel();
      this.port = channel.port1;
      this.port.onmessage = (event) => void this.handlePortMessage(event.data);
      this.port.start();
      targetWindow.postMessage(
        {
          type: FOUNDRY_BRIDGE_INIT_TYPE,
          version: FOUNDRY_BRIDGE_VERSION,
          instanceId: this.instanceId,
          nonce: this.nonce,
        },
        targetOrigin,
        [channel.port2],
      );
    };

    // The frame pings once it listens. `load` can come first and lose the init, and a frame that
    // reloaded needs a new channel: every ping pairs again.
    const onFrameReady = (event: MessageEvent) => {
      if (
        this.disposed ||
        this.iframe !== iframe ||
        event.source !== iframe.contentWindow ||
        event.origin !== targetOrigin ||
        (event.data as { type?: unknown })?.type !== FOUNDRY_BRIDGE_FRAME_READY_TYPE
      ) {
        return;
      }
      this.disposePort();
      connected = false;
      connect();
    };
    window.addEventListener("message", onFrameReady);
    this.frameReadyListener = onFrameReady;

    this.iframeLoadListener = connect;
    iframe.addEventListener("load", connect);
    connect();
  }

  dispose() {
    this.disposed = true;
    this.pendingImports.clear();
    this.inFlightRolls.clear();
    this.completedRequests.clear();
    this.detachIframeLoadListener();
    this.detachFrameReadyListener();
    this.iframe = null;
    this.disposePort();
  }

  private detachIframeLoadListener() {
    if (this.iframe && this.iframeLoadListener) {
      this.iframe.removeEventListener("load", this.iframeLoadListener);
    }
    this.iframeLoadListener = null;
  }

  private detachFrameReadyListener() {
    if (this.frameReadyListener) window.removeEventListener("message", this.frameReadyListener);
    this.frameReadyListener = null;
  }

  private disposePort() {
    this.port?.close();
    this.port = null;
    this.paired = false;
  }

  /** Sends the ERPG app to one of its routes. False until the bridge is paired. */
  navigate(path: string) {
    if (!this.port || !this.paired) return false;
    this.send("bridge.navigate", randomUuid(), { path });
    return true;
  }

  private send<T>(type: string, requestId: string, payload: T) {
    this.port?.postMessage(
      createBridgeEnvelope({
        type,
        requestId,
        payload,
        instanceId: this.instanceId,
        nonce: this.nonce,
      }),
    );
  }

  private isValidEnvelope(value: unknown): value is BridgeEnvelopeV1 {
    return (
      isBridgeEnvelope(value) && value.instanceId === this.instanceId && value.nonce === this.nonce
    );
  }

  private getCapabilities(): FoundryBridgeCapabilities {
    const configuredVisibility = game.settings.get(MODULE_ID, SETTINGS.rollVisibility);
    const defaultRollVisibility = isFoundryRollVisibility(configuredVisibility)
      ? configuredVisibility
      : "public";
    return {
      canImport:
        Boolean(game.user?.isGM) && game.settings.get(MODULE_ID, SETTINGS.importsEnabled) !== false,
      canPublishAttachments:
        Boolean(game.user) && game.settings.get(MODULE_ID, SETTINGS.rollsEnabled) !== false,
      canPublishCards:
        Boolean(game.user) && game.settings.get(MODULE_ID, SETTINGS.rollsEnabled) !== false,
      canPublishChat:
        Boolean(game.user) && game.settings.get(MODULE_ID, SETTINGS.rollsEnabled) !== false,
      defaultRollVisibility,
      foundryVersion: String(game.version ?? game.release?.version ?? "unknown"),
      isGm: Boolean(game.user?.isGM),
      maxFileBytes: FOUNDRY_BRIDGE_MAX_FILE_BYTES,
      moduleVersion: String(game.modules.get(MODULE_ID)?.version ?? "unknown"),
      supportedImportKinds: [...FOUNDRY_IMPORT_KINDS],
      supportedRollVisibilities: [...FOUNDRY_ROLL_VISIBILITIES],
    };
  }

  private pruneCompletedRequests() {
    const oldestAllowed = Date.now() - 10 * 60 * 1000;
    for (const [requestId, completed] of this.completedRequests) {
      if (completed.completedAt < oldestAllowed) this.completedRequests.delete(requestId);
    }
    while (this.completedRequests.size > 500) {
      const first = this.completedRequests.keys().next().value;
      if (!first) break;
      this.completedRequests.delete(first);
    }
  }

  private async handlePortMessage(value: unknown) {
    if (!this.isValidEnvelope(value) || this.disposed) return;
    this.pruneCompletedRequests();

    if (value.type === "bridge.ready") {
      this.paired = true;
      this.send("bridge.capabilities", value.requestId, this.getCapabilities());
      this.iframe?.closest("[data-mini-kraken-shell]")?.setAttribute("data-ready", "true");
      console.info("Mini Kraken | Embed bridge handshake complete");
      return;
    }

    if (value.type === "bridge.route") {
      const pathname = String((value.payload as { pathname?: unknown })?.pathname ?? "");
      const route = pathname.match(/\/embed\/foundry\/(characters|handouts|library|world|storage)/)?.[1];
      if (route) await game.settings.set(MODULE_ID, SETTINGS.lastView, route);
      return;
    }

    const completed = this.completedRequests.get(value.requestId);
    if (completed) {
      this.send(completed.type, value.requestId, completed.payload);
      return;
    }

    try {
      if (value.type === "import.start") {
        await this.startImport(value.requestId, value.payload as FoundryImportStartPayload);
      } else if (value.type === "import.chunk") {
        this.appendChunk(value.requestId, value.payload as FoundryImportChunkPayload);
      } else if (value.type === "import.commit") {
        await this.commitImport(value.requestId, value.payload as FoundryImportCommitPayload);
      } else if (value.type === "import.cancel") {
        this.pendingImports.delete(value.requestId);
        this.send("import.failed", value.requestId, {
          ok: false,
          message: "Import cancelled.",
        } satisfies FoundryOperationResult);
      } else if (value.type === "roll.publish") {
        await this.publishRoll(value.requestId, value.payload as FoundryRollPayload);
      } else if (value.type === "chat.attachment") {
        await this.publishAttachment(value.requestId, value.payload);
      } else if (value.type === "chat.card") {
        await this.publishCard(value.requestId, value.payload);
      }
    } catch (error) {
      const operation = value.type.startsWith("roll.")
        ? "roll"
        : value.type === "chat.attachment" || value.type === "chat.card"
          ? value.type
          : "import";
      this.pendingImports.delete(value.requestId);
      this.send(`${operation}.failed`, value.requestId, {
        ok: false,
        message: toErrorMessage(error),
      } satisfies FoundryOperationResult);
    }
  }

  private async startImport(requestId: string, payload: FoundryImportStartPayload) {
    if (game.settings.get(MODULE_ID, SETTINGS.importsEnabled) === false) {
      throw new Error("Mini Kraken imports are disabled in this world.");
    }
    if (!game.user?.isGM) throw new Error(game.i18n.localize("MINI_KRAKEN.Errors.GmRequired"));
    if (!isFoundryImportManifest(payload?.manifest)) throw new Error("Invalid import manifest.");
    if (payload.manifest.files.length > 100) throw new Error("Import contains too many files.");
    if (this.pendingImports.size >= 2) throw new Error("Another import is already in progress.");

    const files = new Map<string, PendingFile>();
    for (const metadata of payload.manifest.files) {
      assertSafeImportFile(payload.manifest.kind, metadata);
      files.set(metadata.id, {
        metadata,
        bytes: new Uint8Array(metadata.byteLength),
        receivedBytes: 0,
      });
    }
    this.pendingImports.set(requestId, { manifest: payload.manifest, files });
    this.send("import.accepted", requestId, { ok: true });
  }

  private appendChunk(requestId: string, payload: FoundryImportChunkPayload) {
    const pending = this.pendingImports.get(requestId);
    const file = pending?.files.get(payload?.fileId);
    if (!pending || !file || !(payload.chunk instanceof ArrayBuffer)) {
      throw new Error("Unexpected import chunk.");
    }
    if (payload.offset !== file.receivedBytes) throw new Error("Import chunk offset mismatch.");

    const chunk = new Uint8Array(payload.chunk);
    if (file.receivedBytes + chunk.byteLength > file.metadata.byteLength) {
      throw new Error("Import file exceeds its declared size.");
    }
    file.bytes.set(chunk, file.receivedBytes);
    file.receivedBytes += chunk.byteLength;
    this.send("import.progress", requestId, {
      fileId: file.metadata.id,
      receivedBytes: file.receivedBytes,
      totalBytes: file.metadata.byteLength,
    });
  }

  private async commitImport(requestId: string, payload: FoundryImportCommitPayload) {
    const pending = this.pendingImports.get(requestId);
    if (!pending || !isFoundryImportManifest(payload?.manifest)) {
      throw new Error("Import was not initialized.");
    }

    const files: ReceivedBridgeFile[] = [];
    for (const metadata of pending.manifest.files) {
      const pendingFile = pending.files.get(metadata.id);
      if (!pendingFile || pendingFile.receivedBytes !== metadata.byteLength) {
        throw new Error(`File ${metadata.name} is incomplete.`);
      }
      const bytes = pendingFile.bytes;
      if ((await sha256(bytes)) !== metadata.sha256.toLowerCase()) {
        throw new Error(`Checksum mismatch for ${metadata.name}.`);
      }
      files.push({ metadata, bytes });
    }

    const result = await importFoundryMaterial(pending.manifest, files);
    this.pendingImports.delete(requestId);
    this.completedRequests.set(requestId, {
      completedAt: Date.now(),
      type: "import.completed",
      payload: result,
    });
    this.send("import.completed", requestId, result);
  }

  private async publishCard(requestId: string, payload: unknown) {
    if (game.settings.get(MODULE_ID, SETTINGS.rollsEnabled) === false) {
      throw new Error("Mini Kraken chat messages are disabled in this world.");
    }
    if (!isFoundryChatCardPayload(payload)) throw new Error("Invalid card payload.");
    const result = await publishFoundryCard(payload);
    this.completedRequests.set(requestId, {
      completedAt: Date.now(),
      type: "chat.card.completed",
      payload: result,
    });
    this.send("chat.card.completed", requestId, result);
  }

  private async publishAttachment(requestId: string, payload: unknown) {
    if (game.settings.get(MODULE_ID, SETTINGS.rollsEnabled) === false) {
      throw new Error("Mini Kraken chat messages are disabled in this world.");
    }
    if (!isFoundryChatAttachmentPayload(payload)) throw new Error("Invalid attachment payload.");
    const result = await publishFoundryAttachment(payload);
    this.completedRequests.set(requestId, {
      completedAt: Date.now(),
      type: "chat.attachment.completed",
      payload: result,
    });
    this.send("chat.attachment.completed", requestId, result);
  }

  private async publishRoll(requestId: string, roll: FoundryRollPayload) {
    if (this.inFlightRolls.has(requestId)) return;
    if (game.settings.get(MODULE_ID, SETTINGS.rollsEnabled) === false) {
      throw new Error("Mini Kraken rolls are disabled in this world.");
    }
    if (
      !roll ||
      typeof roll.rollId !== "string" ||
      typeof roll.sheetId !== "string" ||
      typeof roll.characterName !== "string" ||
      typeof roll.formula !== "string" ||
      typeof roll.resolvedFormula !== "string" ||
      typeof roll.output !== "string" ||
      typeof roll.result !== "number" ||
      !Number.isFinite(roll.result) ||
      !isFoundryRollVisibility(roll.visibility)
    ) {
      throw new Error("Invalid roll payload.");
    }
    this.inFlightRolls.add(requestId);
    try {
      const result = await publishFoundryRoll(roll);
      this.completedRequests.set(requestId, {
        completedAt: Date.now(),
        type: "roll.completed",
        payload: result,
      });
      this.send("roll.completed", requestId, result);
    } finally {
      this.inFlightRolls.delete(requestId);
    }
  }
}
