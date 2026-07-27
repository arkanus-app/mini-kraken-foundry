import type { FoundryOperationResult, FoundryRollPayload } from "@erpg/foundry-bridge-contract";
import { IMPORT_SCHEMA_VERSION, MODULE_ID } from "./constants";
import { escapeHtml } from "./security";

const getGmRecipients = () =>
  ChatMessage.getWhisperRecipients("GM")
    .map((user: any) => user.id)
    .filter(Boolean);

const resolveWhisper = (roll: FoundryRollPayload) => {
  if (roll.visibility === "public") return [];
  const gmIds = getGmRecipients();
  if (roll.visibility === "blind") return gmIds;
  return Array.from(new Set([...gmIds, game.user.id]));
};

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

  const message = await ChatMessage.create({
    user: game.user.id,
    speaker: {
      alias: roll.characterName,
    },
    content: renderRollCard(roll),
    whisper: resolveWhisper(roll),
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
