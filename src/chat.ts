import type {
  FoundryChatAttachmentPayload,
  FoundryChatCardPayload,
  FoundryOperationResult,
  FoundryRollPayload,
  FoundryRollVisibility,
} from "@erpg/foundry-bridge-contract";
import { IMPORT_SCHEMA_VERSION, MODULE_ID } from "./constants";
import { escapeHtml } from "./security";

const getGmRecipients = () =>
  ChatMessage.getWhisperRecipients("GM")
    .map((user: any) => user.id)
    .filter(Boolean);

const resolveWhisper = (visibility: FoundryRollVisibility) => {
  if (visibility === "public") return [];
  if (visibility === "self") return [game.user.id];
  const gmIds = getGmRecipients();
  if (visibility === "blind") return gmIds;
  return Array.from(new Set([...gmIds, game.user.id]));
};

/**
 * The same roll or attachment can reach Foundry from more than one client (who rolled and the GM
 * both see it in the campaign): the first message wins, the others return it.
 */
const findPublished = (key: "rollId" | "attachmentId" | "cardId", id: string) =>
  game.messages?.find(
    (message: any) =>
      message.flags?.[MODULE_ID]?.roll?.[key] === id ||
      message.flags?.[MODULE_ID]?.attachment?.[key] === id ||
      message.flags?.[MODULE_ID]?.card?.[key] === id,
  );

const alreadyPublished = (message: any): FoundryOperationResult => ({
  ok: true,
  message: game.i18n.localize("MINI_KRAKEN.Notifications.RollPublished"),
  documentIds: [message.id],
});

const renderRollCard = (roll: FoundryRollPayload) => {
  const portrait = roll.characterPhoto
    ? `<img class="mini-kraken-roll__portrait" src="${escapeHtml(roll.characterPhoto)}" alt="">`
    : "";
  const source = roll.sourceLabel
    ? `<div><strong>${escapeHtml(roll.sourceLabel)}</strong></div>`
    : "";
  return `
    <article class="mini-kraken-roll">
      <header class="mini-kraken-roll__header">
        ${portrait}
        <div>
          <strong>${escapeHtml(roll.characterName)}</strong>
          <div>Mini Kraken</div>
        </div>
      </header>
      ${source}
      <div><code>${escapeHtml(roll.formula)}</code></div>
      <div class="mini-kraken-roll__result">${escapeHtml(roll.result)}</div>
      <div>${escapeHtml(roll.output)}</div>
    </article>
  `;
};

export const publishFoundryRoll = async (
  roll: FoundryRollPayload,
): Promise<FoundryOperationResult> => {
  if (!game.user) throw new Error("Foundry user is unavailable.");
  const existing = findPublished("rollId", roll.rollId);
  if (existing) return alreadyPublished(existing);

  const message = await ChatMessage.create({
    user: game.user.id,
    speaker: {
      alias: roll.characterName,
    },
    content: renderRollCard(roll),
    whisper: resolveWhisper(roll.visibility),
    blind: roll.visibility === "blind",
    flags: {
      [MODULE_ID]: {
        schemaVersion: IMPORT_SCHEMA_VERSION,
        source: "erpg",
        roll: {
          rollId: roll.rollId,
          sheetId: roll.sheetId,
          formula: roll.formula,
          resolvedFormula: roll.resolvedFormula,
          result: roll.result,
          visibility: roll.visibility,
          timestamp: roll.timestamp,
        },
      },
    },
  });

  if (!message) throw new Error("Foundry did not create the chat message.");
  return {
    ok: true,
    message: game.i18n.localize("MINI_KRAKEN.Notifications.RollPublished"),
    documentIds: [message.id],
  };
};

const renderAttachmentMedia = (attachment: FoundryChatAttachmentPayload) => {
  const url = escapeHtml(attachment.url);
  const name = escapeHtml(attachment.name);
  if (attachment.mediaType === "image") {
    return `<img class="mini-kraken-attachment__media" src="${url}" alt="${name}">`;
  }
  if (attachment.mediaType === "video") {
    return `<video class="mini-kraken-attachment__media" src="${url}" controls muted loop playsinline></video>`;
  }
  return `<audio class="mini-kraken-attachment__media" src="${url}" controls></audio>`;
};

const renderAttachmentCard = (attachment: FoundryChatAttachmentPayload) => {
  const portrait = attachment.senderPhoto
    ? `<img class="mini-kraken-roll__portrait" src="${escapeHtml(attachment.senderPhoto)}" alt="">`
    : "";
  return `
    <article class="mini-kraken-roll mini-kraken-attachment">
      <header class="mini-kraken-roll__header">
        ${portrait}
        <div>
          <strong>${escapeHtml(attachment.senderName)}</strong>
          <div>Mini Kraken</div>
        </div>
      </header>
      ${renderAttachmentMedia(attachment)}
      <div class="mini-kraken-attachment__name">${escapeHtml(attachment.name)}</div>
    </article>
  `;
};

export const publishFoundryAttachment = async (
  attachment: FoundryChatAttachmentPayload,
): Promise<FoundryOperationResult> => {
  if (!game.user) throw new Error("Foundry user is unavailable.");
  const existing = findPublished("attachmentId", attachment.attachmentId);
  if (existing) return alreadyPublished(existing);

  const message = await ChatMessage.create({
    user: game.user.id,
    speaker: { alias: attachment.senderName },
    content: renderAttachmentCard(attachment),
    whisper: resolveWhisper(attachment.visibility),
    flags: {
      [MODULE_ID]: {
        schemaVersion: IMPORT_SCHEMA_VERSION,
        source: "erpg",
        attachment: {
          attachmentId: attachment.attachmentId,
          url: attachment.url,
          mediaType: attachment.mediaType,
          visibility: attachment.visibility,
          timestamp: attachment.timestamp,
        },
      },
    },
  });
  if (!message) throw new Error("Foundry did not create the chat message.");
  return { ok: true, documentIds: [message.id] };
};

const CARD_KIND_LABEL: Record<FoundryChatCardPayload["kind"], string> = {
  "world-card": "MINI_KRAKEN.Chat.WorldCard",
  handout: "MINI_KRAKEN.Chat.Handout",
  "resource-card": "MINI_KRAKEN.Chat.ResourceCard",
};

const renderChatCard = (card: FoundryChatCardPayload) => {
  const portrait = card.senderPhoto
    ? `<img class="mini-kraken-roll__portrait" src="${escapeHtml(card.senderPhoto)}" alt="">`
    : "";
  const image = card.imageUrl
    ? `<img class="mini-kraken-attachment__media" src="${escapeHtml(card.imageUrl)}" alt="">`
    : "";
  const subtitle = card.subtitle
    ? `<div class="mini-kraken-card__subtitle">${escapeHtml(card.subtitle)}</div>`
    : "";
  const summary = card.summary
    ? `<p class="mini-kraken-card__summary">${escapeHtml(card.summary)}</p>`
    : "";
  return `
    <article class="mini-kraken-roll mini-kraken-card">
      <header class="mini-kraken-roll__header">
        ${portrait}
        <div>
          <strong>${escapeHtml(card.senderName)}</strong>
          <div>${escapeHtml(game.i18n.localize(CARD_KIND_LABEL[card.kind]))}</div>
        </div>
      </header>
      ${image}
      <div class="mini-kraken-card__title">${escapeHtml(card.title)}</div>
      ${subtitle}
      ${summary}
    </article>
  `;
};

export const publishFoundryCard = async (
  card: FoundryChatCardPayload,
): Promise<FoundryOperationResult> => {
  if (!game.user) throw new Error("Foundry user is unavailable.");
  const existing = findPublished("cardId", card.cardId);
  if (existing) return alreadyPublished(existing);

  const message = await ChatMessage.create({
    user: game.user.id,
    speaker: { alias: card.senderName },
    content: renderChatCard(card),
    whisper: resolveWhisper(card.visibility),
    flags: {
      [MODULE_ID]: {
        schemaVersion: IMPORT_SCHEMA_VERSION,
        source: "erpg",
        card: {
          cardId: card.cardId,
          kind: card.kind,
          visibility: card.visibility,
          timestamp: card.timestamp,
        },
      },
    },
  });
  if (!message) throw new Error("Foundry did not create the chat message.");
  return { ok: true, documentIds: [message.id] };
};
