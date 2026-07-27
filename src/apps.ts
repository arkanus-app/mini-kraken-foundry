import { buildEmbedUrl, MODULE_ID, SETTINGS } from "./constants";
import { FoundryBridgeSession } from "./bridge";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

interface FoundryApplicationInstance {
  element: HTMLElement | { 0?: HTMLElement };
  _onRender(context: unknown, options: unknown): Promise<void>;
  close(options?: unknown): Promise<unknown>;
  render(options?: Record<string, unknown>): Promise<unknown>;
}

type FoundryApplicationConstructor = new (
  options?: Record<string, unknown>,
) => FoundryApplicationInstance;

const FoundryApplicationBase = HandlebarsApplicationMixin(
  ApplicationV2,
) as FoundryApplicationConstructor;

interface MiniKrakenAppOptions {
  sheetId?: string;
  view?: string;
}

class MiniKrakenApplicationBase extends FoundryApplicationBase {
  static DEFAULT_OPTIONS = {
    id: "mini-kraken",
    classes: ["mini-kraken"],
    tag: "section",
    position: { width: 980, height: 760 },
    window: {
      title: "MINI_KRAKEN.Title",
      icon: "fa-solid fa-book-open",
      resizable: true,
    },
  };

  static PARTS = {
    content: {
      template: `modules/${MODULE_ID}/templates/embed.hbs`,
    },
  };

  protected bridge = new FoundryBridgeSession();
  protected embedPath = "";

  async _prepareContext() {
    return {
      src: buildEmbedUrl(this.embedPath),
      title: game.i18n.localize("MINI_KRAKEN.Title"),
    };
  }

  async _onRender(context: unknown, options: unknown) {
    await super._onRender(context, options);
    const element = this.element instanceof HTMLElement ? this.element : this.element?.[0];
    const iframe = element?.querySelector?.("[data-mini-kraken-frame]");
    if (iframe instanceof HTMLIFrameElement) this.bridge.attach(iframe);
  }

  async close(options?: unknown) {
    this.bridge.dispose();
    return super.close(options);
  }
}

export class MiniKrakenApplication extends MiniKrakenApplicationBase {
  static DEFAULT_OPTIONS = {
    ...MiniKrakenApplicationBase.DEFAULT_OPTIONS,
    id: "mini-kraken-main",
  };

  constructor(options: MiniKrakenAppOptions = {}) {
    const width = Number(game.settings.get(MODULE_ID, SETTINGS.width)) || 980;
    const height = Number(game.settings.get(MODULE_ID, SETTINGS.height)) || 760;
    super({ position: { width, height } });
    const lastView = String(game.settings.get(MODULE_ID, SETTINGS.lastView) ?? "characters");
    this.embedPath = `/${options.view || lastView}`;
  }
}

export class MiniKrakenSheetApplication extends MiniKrakenApplicationBase {
  static DEFAULT_OPTIONS = {
    ...MiniKrakenApplicationBase.DEFAULT_OPTIONS,
    id: "mini-kraken-sheet-{id}",
    position: { width: 1100, height: 820 },
    window: {
      ...MiniKrakenApplicationBase.DEFAULT_OPTIONS.window,
      title: "MINI_KRAKEN.Title",
    },
  };

  constructor(sheetId: string) {
    super({ id: `mini-kraken-sheet-${sheetId}` });
    this.embedPath = `/sheets/${encodeURIComponent(sheetId)}`;
  }
}
