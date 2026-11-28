export const MODULE_ID = "mini-kraken";

/** The Mini Kraken logo as an icon class (CSS mask in mini-kraken.css, takes the text color). */
export const KRAKEN_ICON_CLASS = "mini-kraken-icon";
export const OFFICIAL_ERPG_ORIGIN = "https://erpg.app";
export const IMPORT_SCHEMA_VERSION = 1;

export const SETTINGS = {
  width: "windowWidth",
  height: "windowHeight",
  lastView: "lastView",
  rollVisibility: "rollVisibility",
  importsEnabled: "importsEnabled",
  rollsEnabled: "rollsEnabled",
  developmentOrigin: "developmentOrigin",
} as const;

export const getConfiguredErpgOrigin = () => {
  if (!__MINI_KRAKEN_DEV__) return OFFICIAL_ERPG_ORIGIN;
  const developmentOrigin = String(game.settings.get(MODULE_ID, SETTINGS.developmentOrigin) ?? "");
  const candidate = developmentOrigin.trim();
  if (!candidate) return OFFICIAL_ERPG_ORIGIN;

  try {
    const parsed = new URL(candidate);
    return parsed.origin;
  } catch {
    return OFFICIAL_ERPG_ORIGIN;
  }
};

export const buildEmbedUrl = (path = "") => {
  const origin = getConfiguredErpgOrigin();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`/embed/foundry${normalizedPath === "/" ? "" : normalizedPath}`, origin);
  url.searchParams.set("embedded_client", "foundry");
  return url.toString();
};
