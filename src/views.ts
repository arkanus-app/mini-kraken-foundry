import { MiniKrakenApplication } from "./apps";

/**
 * Shortcuts of the Mini Kraken scene controls. They all lead into the one Mini Kraken window,
 * which runs the ordinary ERPG interface (its own menu navigates everywhere else).
 */
export const MINI_KRAKEN_VIEWS = [
  { view: "home", path: "/dashboard", icon: "fa-solid fa-house", label: "MINI_KRAKEN.Views.Home" },
  {
    view: "characters",
    path: "/dashboard/characters",
    icon: "fa-solid fa-users",
    label: "MINI_KRAKEN.Views.Characters",
  },
  {
    view: "handouts",
    path: "/dashboard/handouts",
    icon: "fa-solid fa-file-lines",
    label: "MINI_KRAKEN.Views.Handouts",
  },
  {
    view: "library",
    path: "/dashboard/library",
    icon: "fa-solid fa-book",
    label: "MINI_KRAKEN.Views.Library",
  },
  {
    view: "storage",
    path: "/dashboard/storage",
    icon: "fa-solid fa-hard-drive",
    label: "MINI_KRAKEN.Views.Storage",
  },
  {
    view: "world",
    path: "/dashboard/world",
    icon: "fa-solid fa-earth-americas",
    label: "MINI_KRAKEN.Views.World",
  },
  {
    view: "animator",
    path: "/tools/animator",
    icon: "fa-solid fa-wand-magic-sparkles",
    label: "MINI_KRAKEN.Views.Animator",
  },
  {
    view: "token-cropper",
    path: "/tools/token-cropper",
    icon: "fa-solid fa-crop-simple",
    label: "MINI_KRAKEN.Views.TokenCropper",
  },
] as const;

export type MiniKrakenView = (typeof MINI_KRAKEN_VIEWS)[number]["view"];

export const isMiniKrakenView = (value: unknown): value is MiniKrakenView =>
  MINI_KRAKEN_VIEWS.some((entry) => entry.view === value);

/** The ERPG app runs under this prefix of the embed, with its ordinary routes below it. */
const APP_PREFIX = "/app";

let application: MiniKrakenApplication | null = null;

/**
 * Opens the Mini Kraken window on an area. An open window navigates in place (no reload, the
 * ERPG state is kept); until its bridge is paired it simply comes forward.
 */
export const openView = (view: MiniKrakenView = "home") => {
  const entry = MINI_KRAKEN_VIEWS.find((candidate) => candidate.view === view);
  const path = entry?.path ?? "/dashboard";
  if (application?.rendered) {
    application.navigate(path);
    return application.render({ force: true });
  }
  application = new MiniKrakenApplication({ path: `${APP_PREFIX}${path}` });
  return application.render({ force: true });
};
