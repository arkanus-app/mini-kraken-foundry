import {
  buildEmbedUrl,
  type EmbedLayout,
  MODULE_ID,
  SETTINGS,
  WINDOW_FRAME_NAME,
} from "./constants";
import { FoundryBridgeSession } from "./bridge";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

interface FoundryApplicationInstance {
  element: HTMLElement | { 0?: HTMLElement };
  rendered: boolean;
  _onRender(context: unknown, options: unknown): Promise<void>;
  close(options?: unknown): Promise<unknown>;
  render(options?: unknown, legacyOptions?: unknown): Promise<unknown>;
  bringToFront?(): void;
}

type FoundryApplicationConstructor = new (
  options?: Record<string, unknown>,
) => FoundryApplicationInstance;

const FoundryApplicationBase = HandlebarsApplicationMixin(
  ApplicationV2,
) as FoundryApplicationConstructor;

interface MiniKrakenAppOptions {
  view?: string;
  id?: string;
  title?: string;
  layout?: EmbedLayout;
}

const getRootElement = (app: FoundryApplicationInstance) =>
  app.element instanceof HTMLElement ? app.element : app.element?.[0];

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
  protected embedLayout: EmbedLayout = "tabs";

  async _prepareContext() {
    return {
      src: buildEmbedUrl(this.embedPath),
      title: game.i18n.localize("MINI_KRAKEN.Title"),
      frameName: this.embedLayout === "window" ? WINDOW_FRAME_NAME : "",
    };
  }

  async _onRender(context: unknown, options: unknown) {
    await super._onRender(context, options);
    const iframe = getRootElement(this)?.querySelector?.("[data-mini-kraken-frame]");
    if (iframe instanceof HTMLIFrameElement) this.bridge.attach(iframe);
  }

  /** Rendering again would reload the frame and lose the ERPG state: bring the window up instead. */
  async render(options?: unknown, legacyOptions?: unknown) {
    if (this.rendered && getRootElement(this)?.querySelector?.("[data-mini-kraken-frame]")) {
      this.bringToFront?.();
      return this;
    }
    return super.render(options, legacyOptions);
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
    super({
      position: { width, height },
      ...(options.id ? { id: options.id } : {}),
      ...(options.title ? { window: { title: options.title } } : {}),
    });
    const lastView = String(game.settings.get(MODULE_ID, SETTINGS.lastView) ?? "characters");
    this.embedPath = `/${options.view || lastView}`;
    this.embedLayout = options.layout ?? "tabs";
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
