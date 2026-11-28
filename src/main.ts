import { MiniKrakenApplication, MiniKrakenSheetApplication } from "./apps";
import { MODULE_ID, SETTINGS } from "./constants";
import { isMiniKrakenView, MINI_KRAKEN_VIEWS, openView } from "./views";

let mainApplication: MiniKrakenApplication | null = null;
const sheetApplications = new Map<string, MiniKrakenSheetApplication>();

const open = (options: { view?: string } = {}) => {
  mainApplication ??= new MiniKrakenApplication(options);
  return mainApplication.render({ force: true });
};

const openSheet = (sheetId: string) => {
  const normalizedId = String(sheetId ?? "").trim();
  if (!normalizedId) throw new Error("sheetId is required.");
  let application = sheetApplications.get(normalizedId);
  if (!application) {
    application = new MiniKrakenSheetApplication(normalizedId);
    sheetApplications.set(normalizedId, application);
  }
  return application.render({ force: true });
};

const registerSettings = () => {
  game.settings.register(MODULE_ID, SETTINGS.width, {
    name: "MINI_KRAKEN.Settings.Width",
    scope: "client",
    config: true,
    type: Number,
    default: 980,
    range: { min: 480, max: 1800, step: 20 },
  });
  game.settings.register(MODULE_ID, SETTINGS.height, {
    name: "MINI_KRAKEN.Settings.Height",
    scope: "client",
    config: true,
    type: Number,
    default: 760,
    range: { min: 480, max: 1200, step: 20 },
  });
  game.settings.register(MODULE_ID, SETTINGS.lastView, {
    name: "MINI_KRAKEN.Settings.LastView",
    scope: "client",
    config: false,
    type: String,
    default: "characters",
  });
  game.settings.register(MODULE_ID, SETTINGS.rollVisibility, {
    name: "MINI_KRAKEN.Settings.RollVisibility",
    scope: "client",
    config: true,
    type: String,
    choices: {
      public: "MINI_KRAKEN.RollVisibility.Public",
      gm: "MINI_KRAKEN.RollVisibility.Gm",
      blind: "MINI_KRAKEN.RollVisibility.Blind",
    },
    default: "public",
  });
  game.settings.register(MODULE_ID, SETTINGS.importsEnabled, {
    name: "MINI_KRAKEN.Settings.ImportsEnabled",
    scope: "world",
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  });
  game.settings.register(MODULE_ID, SETTINGS.rollsEnabled, {
    name: "MINI_KRAKEN.Settings.RollsEnabled",
    scope: "world",
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  });
  game.settings.register(MODULE_ID, SETTINGS.developmentOrigin, {
    name: "ERPG development origin",
    scope: "client",
    config: __MINI_KRAKEN_DEV__,
    type: String,
    default: "",
  });
};

/**
 * Own group in the scene controls, one button per area: each opens its own window. Verified on
 * v14 build 367: a group without a canvas layer only shows its tools.
 */
const registerSceneControl = (controls: Record<string, any>) => {
  const tools: Record<string, unknown> = {};
  MINI_KRAKEN_VIEWS.forEach((entry, order) => {
    tools[entry.view] = {
      name: entry.view,
      title: entry.label,
      icon: entry.icon,
      order,
      button: true,
      visible: true,
      onChange: () => void openView(entry.view),
    };
  });
  controls.miniKraken = {
    name: "miniKraken",
    title: "MINI_KRAKEN.Title",
    icon: "fa-solid fa-book-open",
    order: Object.keys(controls).length,
    visible: true,
    activeTool: MINI_KRAKEN_VIEWS[0].view,
    tools,
  };
};

Hooks.once("init", () => {
  registerSettings();
  game.keybindings.register(MODULE_ID, "open", {
    name: "MINI_KRAKEN.Open",
    editable: [{ key: "KeyK", modifiers: ["Alt"] }],
    onDown: () => {
      void open();
      return true;
    },
  });

  const module = game.modules.get(MODULE_ID);
  if (module) {
    module.api = {
      open,
      openView: (view: string) => {
        if (!isMiniKrakenView(view)) throw new Error(`Unknown Mini Kraken view: ${view}`);
        return openView(view);
      },
      openSheet,
    };
  }
});

Hooks.on("getSceneControlButtons", registerSceneControl);

Hooks.once("ready", () => {
  console.info("Mini Kraken | Foundry bridge ready");
});
