import type {
  FoundryBridgeFileMetadata,
  FoundryImportManifest,
  FoundryOperationResult,
} from "@erpg/foundry-bridge-contract";
import { IMPORT_SCHEMA_VERSION, MODULE_ID } from "./constants";
import { escapeHtml, sanitizeFileName, sanitizeImportedHtml } from "./security";

export interface ReceivedBridgeFile {
  metadata: FoundryBridgeFileMetadata;
  bytes: Uint8Array;
}

const MIME_EXTENSION: Record<string, string> = {
  "application/pdf": "pdf",
  "audio/aac": "aac",
  "audio/flac": "flac",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "image/bmp": "bmp",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "model/gltf-binary": "glb",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

const getPersistentFilePicker = () =>
  foundry?.applications?.apps?.FilePicker ?? foundry?.applications?.api?.FilePicker;

const createdDirectories = new Set<string>();

/**
 * `uploadPersistent` writes to `modules/<id>/storage/<path>` but does not create the folders:
 * without them every upload failed with "Target directory … does not exist".
 */
const ensurePersistentDirectory = async (FilePicker: any, path: string) => {
  let current = `modules/${MODULE_ID}/storage`;
  for (const segment of path.split("/").filter(Boolean)) {
    current = `${current}/${segment}`;
    if (createdDirectories.has(current)) continue;
    try {
      await FilePicker.createDirectory("data", current, {});
    } catch (error) {
      if (!String((error as Error)?.message ?? error).includes("EEXIST")) throw error;
    }
    createdDirectories.add(current);
  }
};

const assertAudioDurationLimit = async (file: ReceivedBridgeFile) => {
  const blob = new Blob([file.bytes.buffer as ArrayBuffer], { type: file.metadata.mime });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const audio = new Audio();
      const timeoutId = window.setTimeout(
        () => reject(new Error("Could not validate audio duration.")),
        10_000,
      );
      audio.preload = "metadata";
      audio.onloadedmetadata = () => {
        window.clearTimeout(timeoutId);
        resolve(audio.duration);
      };
      audio.onerror = () => {
        window.clearTimeout(timeoutId);
        reject(new Error("Could not validate audio duration."));
      };
      audio.src = objectUrl;
    });
    if (!Number.isFinite(duration) || duration > 30 * 60) {
      throw new Error("Audio exceeds the 30 minute limit.");
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

const createFlags = (manifest: FoundryImportManifest, hashes: string[]) => ({
  [MODULE_ID]: {
    schemaVersion: IMPORT_SCHEMA_VERSION,
    source: "erpg",
    sourceId: manifest.sourceId,
    sourceRevision: manifest.sourceRevision ?? null,
    kind: manifest.kind,
    hashes,
    importedAt: new Date().toISOString(),
  },
});

const uploadBridgeFile = async (
  manifest: FoundryImportManifest,
  received: ReceivedBridgeFile,
) => {
  const FilePicker = getPersistentFilePicker();
  if (!FilePicker?.uploadPersistent) {
    throw new Error("Foundry v14 persistent storage API is unavailable.");
  }

  const extension =
    MIME_EXTENSION[received.metadata.mime] ??
    sanitizeFileName(received.metadata.name).split(".").at(-1) ??
    "bin";
  const hashPrefix = received.metadata.sha256.slice(0, 20).toLowerCase();
  const sourceId = sanitizeFileName(manifest.sourceId);
  const category = sanitizeFileName(manifest.category || manifest.kind);
  const baseName = sanitizeFileName(received.metadata.name).replace(/\.[^.]+$/, "");
  const path = `${category}/${sourceId}`;
  const filename = `${baseName}-${hashPrefix}.${extension}`;
  const file = new File([received.bytes.buffer as ArrayBuffer], filename, {
    type: received.metadata.mime,
  });
  await ensurePersistentDirectory(FilePicker, path);
  const result = await FilePicker.uploadPersistent(
    MODULE_ID,
    path,
    file,
    {},
    { notify: false },
  );
  const uploadedPath =
    typeof result === "string"
      ? result
      : typeof result?.path === "string"
        ? result.path
        : typeof result?.url === "string"
          ? result.url
          : "";

  if (!uploadedPath) {
    throw new Error(`Foundry did not return a path for ${received.metadata.name}.`);
  }
  return uploadedPath;
};

const createPrivateJournal = async (
  name: string,
  pages: Record<string, unknown>[],
  flags: Record<string, unknown>,
) => {
  const document = await JournalEntry.create({
    name,
    pages,
    ownership: {
      default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE,
    },
    flags,
  });
  if (!document) throw new Error("Foundry did not create the JournalEntry.");
  return document;
};

const getOrCreatePlaylist = async (name: string) => {
  const existing = game.playlists?.find((playlist: any) => playlist.name === name);
  if (existing) return existing;
  const playlist = await Playlist.create({
    name,
    mode: CONST.PLAYLIST_MODES?.SEQUENTIAL ?? 0,
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
  });
  if (!playlist) throw new Error(`Could not create playlist ${name}.`);
  return playlist;
};

const importAudio = async (
  manifest: FoundryImportManifest,
  uploadedPaths: string[],
  flags: Record<string, unknown>,
) => {
  const playlistName =
    manifest.kind === "audio-effect" ? "Mini Kraken — Efeitos" : "Mini Kraken — Trilhas";
  const playlist = await getOrCreatePlaylist(playlistName);
  const sounds = uploadedPaths.map((path, index) => ({
    name: manifest.files[index]?.name || manifest.title,
    path,
    repeat: false,
    volume: 0.8,
    flags,
  }));
  const created = await playlist.createEmbeddedDocuments("PlaylistSound", sounds);
  return created.map((sound: any) => sound.id);
};

const importWorldEntry = async (
  manifest: FoundryImportManifest,
  flags: Record<string, unknown>,
) => {
  const documentIds: string[] = [];
  const publicHtml = sanitizeImportedHtml(manifest.publicHtml ?? "");
  const publicJournal = await createPrivateJournal(
    manifest.title,
    [
      {
        name: manifest.title,
        type: "text",
        text: {
          content: publicHtml || `<p>${escapeHtml(manifest.title)}</p>`,
          format: CONST.JOURNAL_ENTRY_PAGE_FORMATS?.HTML ?? 1,
        },
      },
    ],
    flags,
  );
  documentIds.push(publicJournal.id);

  const privateNotes = (manifest.privateNotes ?? "").trim();
  if (privateNotes) {
    const privateJournal = await createPrivateJournal(
      `${manifest.title} — Notas do mestre`,
      [
        {
          name: "Notas do mestre",
          type: "text",
          text: {
            content: `<p>${escapeHtml(privateNotes).replaceAll("\n", "<br>")}</p>`,
            format: CONST.JOURNAL_ENTRY_PAGE_FORMATS?.HTML ?? 1,
          },
        },
      ],
      flags,
    );
    documentIds.push(privateJournal.id);
  }

  return documentIds;
};

const importJournalMedia = async (
  manifest: FoundryImportManifest,
  uploadedPaths: string[],
  flags: Record<string, unknown>,
) => {
  const pages = uploadedPaths.map((path, index) => {
    const file = manifest.files[index];
    const type =
      manifest.kind === "pdf"
        ? "pdf"
        : manifest.kind === "video"
          ? "video"
          : "image";
    return {
      name: file?.role === "page" ? `Página ${(file.pageIndex ?? index) + 1}` : file?.name,
      type,
      src: path,
      ...(type === "video" ? { video: { controls: true, autoplay: false, loop: false } } : {}),
    };
  });
  const journal = await createPrivateJournal(manifest.title, pages, flags);
  return [journal.id];
};

export const importFoundryMaterial = async (
  manifest: FoundryImportManifest,
  files: ReceivedBridgeFile[],
): Promise<FoundryOperationResult> => {
  if (!game.user?.isGM) {
    throw new Error(game.i18n.localize("MINI_KRAKEN.Errors.GmRequired"));
  }

  if (manifest.kind === "audio-track" || manifest.kind === "audio-effect") {
    for (const file of files) await assertAudioDurationLimit(file);
  }

  const uploadedPaths: string[] = [];
  for (const file of files) {
    uploadedPaths.push(await uploadBridgeFile(manifest, file));
  }

  const flags = createFlags(
    manifest,
    manifest.files.map((file) => file.sha256),
  );
  let documentIds: string[] = [];

  if (manifest.kind === "world-entry") {
    documentIds = await importWorldEntry(manifest, flags);
  } else if (manifest.kind === "audio-track" || manifest.kind === "audio-effect") {
    documentIds = await importAudio(manifest, uploadedPaths, flags);
  } else if (manifest.kind !== "token" && manifest.kind !== "model") {
    documentIds = await importJournalMedia(manifest, uploadedPaths, flags);
  }

  return {
    ok: true,
    message: game.i18n.localize("MINI_KRAKEN.Notifications.Imported"),
    documentIds,
    paths: uploadedPaths,
  };
};
