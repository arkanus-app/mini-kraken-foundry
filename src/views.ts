import { MiniKrakenApplication } from "./apps";

/** Mini Kraken areas that open as their own Foundry window. */
export const MINI_KRAKEN_VIEWS = [
  { view: "characters", icon: "fa-solid fa-users", label: "MINI_KRAKEN.Views.Characters" },
  { view: "handouts", icon: "fa-solid fa-file-lines", label: "MINI_KRAKEN.Views.Handouts" },
  { view: "library", icon: "fa-solid fa-book", label: "MINI_KRAKEN.Views.Library" },
  { view: "storage", icon: "fa-solid fa-hard-drive", label: "MINI_KRAKEN.Views.Storage" },
  { view: "world", icon: "fa-solid fa-earth-americas", label: "MINI_KRAKEN.Views.World" },
  { view: "animator", icon: "fa-solid fa-wand-magic-sparkles", label: "MINI_KRAKEN.Views.Animator" },
  { view: "token-cropper", icon: "fa-solid fa-crop-simple", label: "MINI_KRAKEN.Views.TokenCropper" },
] as const;

export type MiniKrakenView = (typeof MINI_KRAKEN_VIEWS)[number]["view"];

export const isMiniKrakenView = (value: unknown): value is MiniKrakenView =>
  MINI_KRAKEN_VIEWS.some((entry) => entry.view === value);

const viewApplications = new Map<MiniKrakenView, MiniKrakenApplication>();

/** Opens (or brings forward) the window of one area. Each area keeps its own frame and state. */
export const openView = (view: MiniKrakenView) => {
  let application = viewApplications.get(view);
  if (!application) {
    const entry = MINI_KRAKEN_VIEWS.find((candidate) => candidate.view === view);
    application = new MiniKrakenApplication({
      view,
      id: `mini-kraken-view-${view}`,
      layout: "window",
      title: entry ? game.i18n.localize(entry.label) : undefined,
    });
    viewApplications.set(view, application);
  }
  return application.render({ force: true });
};
