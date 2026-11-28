import type {
  FoundryBridgeFileMetadata,
  FoundryImportKind,
} from "@erpg/foundry-bridge-contract";

const SAFE_HTML_TAGS = new Set([
  "A",
  "B",
  "BLOCKQUOTE",
  "BR",
  "CODE",
  "DIV",
  "EM",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HR",
  "I",
  "IMG",
  "LI",
  "OL",
  "P",
  "PRE",
  "S",
  "SPAN",
  "STRONG",
  "TABLE",
  "TBODY",
  "TD",
  "TH",
  "THEAD",
  "TR",
  "U",
  "UL",
]);

const SAFE_ATTRIBUTES = new Set(["alt", "class", "colspan", "href", "rowspan", "src", "title"]);

const isSafeUrl = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("/")) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const sanitizeImportedHtml = (value: string) => {
  const parser = new DOMParser();
  const document = parser.parseFromString(value, "text/html");

  for (const element of Array.from(document.body.querySelectorAll("*"))) {
    if (!SAFE_HTML_TAGS.has(element.tagName)) {
      element.replaceWith(...Array.from(element.childNodes));
      continue;
    }

    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (!SAFE_ATTRIBUTES.has(name)) {
        element.removeAttribute(attribute.name);
        continue;
      }
      if ((name === "href" || name === "src") && !isSafeUrl(attribute.value)) {
        element.removeAttribute(attribute.name);
      }
    }

    if (element.tagName === "A") {
      element.setAttribute("rel", "noopener noreferrer");
    }
  }

  return document.body.innerHTML;
};

export const escapeHtml = (value: unknown) => {
  const text = String(value ?? "");
  const foundryEscape = foundry?.utils?.escapeHTML;
  if (typeof foundryEscape === "function") return foundryEscape(text);
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
};

export const sanitizeFileName = (value: string) => {
  const withoutPath = value.replaceAll("\\", "/").split("/").at(-1) ?? "file";
  const normalized = withoutPath
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
  return normalized.slice(0, 180) || "file";
};

const SAFE_MIME_BY_KIND: Record<FoundryImportKind, Set<string>> = {
  handout: new Set(["image/jpeg", "image/png", "image/webp"]),
  "world-entry": new Set(["image/jpeg", "image/png", "image/webp"]),
  image: new Set(["image/bmp", "image/gif", "image/jpeg", "image/png", "image/webp"]),
  pdf: new Set(["application/pdf"]),
  video: new Set(["video/mp4", "video/quicktime", "video/webm"]),
  "audio-track": new Set([
    "audio/aac",
    "audio/flac",
    "audio/mpeg",
    "audio/mp4",
    "audio/ogg",
    "audio/wav",
    "audio/x-wav",
  ]),
  "audio-effect": new Set([
    "audio/aac",
    "audio/flac",
    "audio/mpeg",
    "audio/mp4",
    "audio/ogg",
    "audio/wav",
    "audio/x-wav",
  ]),
  // WebM: animated tokens from the token animator.
  token: new Set(["image/jpeg", "image/png", "image/webp", "video/webm"]),
  model: new Set(["model/gltf-binary", "application/octet-stream"]),
};

const SAFE_EXTENSIONS_BY_KIND: Record<FoundryImportKind, Set<string>> = {
  handout: new Set(["jpg", "jpeg", "png", "webp"]),
  "world-entry": new Set(["jpg", "jpeg", "png", "webp"]),
  image: new Set(["bmp", "gif", "jpg", "jpeg", "png", "webp"]),
  pdf: new Set(["pdf"]),
  video: new Set(["mov", "mp4", "webm"]),
  "audio-track": new Set(["aac", "flac", "m4a", "mp3", "ogg", "wav"]),
  "audio-effect": new Set(["aac", "flac", "m4a", "mp3", "ogg", "wav"]),
  token: new Set(["jpg", "jpeg", "png", "webp", "webm"]),
  model: new Set(["glb"]),
};

export const assertSafeImportFile = (
  kind: FoundryImportKind,
  metadata: FoundryBridgeFileMetadata,
) => {
  const safeName = sanitizeFileName(metadata.name);
  const hasUnsafeCharacter = Array.from(metadata.name).some(
    (character) =>
      character === "/" || character === "\\" || character.charCodeAt(0) < 32,
  );
  if (
    !safeName ||
    metadata.name.length > 240 ||
    hasUnsafeCharacter
  ) {
    throw new Error(`Invalid file name: ${metadata.name}`);
  }
  const extension = safeName.split(".").at(-1)?.toLowerCase() ?? "";
  if (!SAFE_EXTENSIONS_BY_KIND[kind].has(extension)) {
    throw new Error(`Unsupported file extension for ${kind}: ${extension || "none"}`);
  }
  if (!SAFE_MIME_BY_KIND[kind].has(metadata.mime.toLowerCase())) {
    throw new Error(`Unsupported MIME type for ${kind}: ${metadata.mime}`);
  }
};
