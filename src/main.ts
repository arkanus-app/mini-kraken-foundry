import { MiniKrakenApplication, MiniKrakenSheetApplication } from "./apps";
import { MODULE_ID, SETTINGS } from "./constants";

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

const registerSceneControl = (controls: Record<string, any>) => {
  const toolName = "miniKraken";
  const tool = {
    name: toolName,
    title: "MINI_KRAKEN.Open",
    icon: "fa-solid fa-book-open",
    order: Object.keys(controls.tokens?.tools ?? {}).length,
    button: true,
    visible: true,
    onChange: () => open(),
  };

  if (controls.tokens?.tools) {
    controls.tokens.tools[toolName] = tool;
    return;
  }

  controls["mini-kraken"] = {
    name: "mini-kraken",
    title: "MINI_KRAKEN.Title",
    icon: "fa-solid fa-book-open",
    order: Object.keys(controls).length,
    tools: {
      [toolName]: tool,
    },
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
      openSheet,
    };
  }
});

Hooks.on("getSceneControlButtons", registerSceneControl);

Hooks.once("ready", () => {
  console.info("Mini Kraken | Foundry bridge ready");
});
