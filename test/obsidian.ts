// A minimal stand-in for the parts of the Obsidian API the plugin uses.

export type BasesPropertyId = `${"note" | "formula" | "file"}.${string}`;

export interface MockNotice {
  message: string | DocumentFragment;
  duration?: number;
  hidden: boolean;
  hide(): void;
}

export const notices: MockNotice[] = [];

export class Notice implements MockNotice {
  hidden = false;
  constructor(
    public message: string | DocumentFragment,
    public duration?: number,
  ) {
    notices.push(this);
  }
  hide(): void {
    this.hidden = true;
  }
}

export class Keymap {
  static isModEvent(evt: MouseEvent | KeyboardEvent): boolean {
    return Boolean(evt.metaKey || evt.ctrlKey);
  }
}

export function setIcon(el: HTMLElement, iconId: string): void {
  el.dataset.icon = iconId;
}

export function normalizePath(path: string): string {
  const cleaned = path.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/+|\/+$/g, "");
  return cleaned || "/";
}

export function parsePropertyId(propertyId: BasesPropertyId): {
  type: "note" | "formula" | "file";
  name: string;
} {
  const dot = propertyId.indexOf(".");
  return {
    type: propertyId.slice(0, dot) as "note" | "formula" | "file",
    name: propertyId.slice(dot + 1),
  };
}

export class TFile {
  basename: string;
  constructor(
    public path: string,
    public stat: { mtime: number; ctime?: number; size?: number } = { mtime: Date.now() },
  ) {
    const filename = path.split("/").pop() ?? path;
    this.basename = filename.replace(/\.md$/i, "");
  }
}

export class Value {
  constructor(private raw: unknown) {}
  isTruthy(): boolean {
    return Boolean(this.raw);
  }
  toString(): string {
    return String(this.raw ?? "");
  }
}

export class BasesEntry {
  constructor(
    public file: TFile,
    private values: Record<string, unknown> = {},
  ) {}

  getValue(propertyId: BasesPropertyId): Value | null {
    if (!(propertyId in this.values)) return null;
    return new Value(this.values[propertyId]);
  }
}

export class BasesEntryGroup {
  constructor(
    public entries: BasesEntry[],
    public key?: Value,
  ) {}
  hasKey(): boolean {
    return this.key !== undefined;
  }
}

export class BasesQueryResult {
  constructor(
    public data: BasesEntry[],
    public groupedData: BasesEntryGroup[] = [new BasesEntryGroup(data)],
  ) {}
}

export class BasesViewConfig {
  name = "Active";
  constructor(private options: Record<string, unknown> = {}) {}
  get(key: string): unknown {
    return this.options[key];
  }
  getAsPropertyId(key: string): BasesPropertyId | null {
    const value = this.options[key];
    return typeof value === "string" && value.includes(".")
      ? (value as BasesPropertyId)
      : null;
  }
}

export interface MockApp {
  vault: {
    cachedRead: (file: TFile) => Promise<string>;
  };
  workspace: {
    openLinkText: (path: string, sourcePath: string, newLeaf?: boolean | string) => Promise<void>;
    trigger: (name: string, ...args: unknown[]) => void;
  };
  fileManager: {
    processFrontMatter: (
      file: TFile,
      fn: (frontmatter: Record<string, unknown>) => void,
    ) => Promise<void>;
  };
}

export interface QueryController {
  app: MockApp;
  config: BasesViewConfig;
  data: BasesQueryResult;
}

export abstract class BasesView {
  abstract type: string;
  app: MockApp;
  config: BasesViewConfig;
  data: BasesQueryResult;
  allProperties: BasesPropertyId[] = [];

  protected constructor(controller: QueryController) {
    this.app = controller.app;
    this.config = controller.config;
    this.data = controller.data;
  }

  abstract onDataUpdated(): void;
}

export class PluginSettingTab {
  containerEl: HTMLElement = document.createElement("div");
  constructor(
    public app: unknown,
    public plugin: unknown,
  ) {}
  display(): void {}
}

export class Setting {
  constructor(public containerEl: HTMLElement) {}
  setName(_name: string): this {
    return this;
  }
  setDesc(_desc: string): this {
    return this;
  }
  addText(cb: (text: {
    setPlaceholder: (p: string) => unknown;
    setValue: (v: string) => unknown;
    onChange: (fn: (v: string) => void) => unknown;
  }) => void): this {
    const text = {
      setPlaceholder: () => text,
      setValue: () => text,
      onChange: () => text,
    };
    cb(text);
    return this;
  }
}

export class Modal {
  contentEl: HTMLElement = document.createElement("div");
  opened = false;
  closed = false;
  constructor(public app: unknown) {}
  open(): void {
    this.opened = true;
    this.onOpen();
  }
  close(): void {
    this.closed = true;
    this.onClose();
  }
  onOpen(): void {}
  onClose(): void {}
}

export class Plugin {
  registeredBasesViews: Record<string, unknown> = {};
  registeredCommands: Record<string, unknown> = {};
  settingTabs: unknown[] = [];
  private storedData: unknown = null;

  constructor(
    public app: unknown,
    public manifest?: unknown,
  ) {}
  onload(): void | Promise<void> {}
  onunload(): void {}
  async loadData(): Promise<unknown> {
    return this.storedData;
  }
  async saveData(data: unknown): Promise<void> {
    this.storedData = data;
  }
  addCommand(command: { id: string; name: string; callback?: () => void }): unknown {
    this.registeredCommands[command.id] = command;
    return command;
  }
  addSettingTab(tab: unknown): void {
    this.settingTabs.push(tab);
  }
  registerBasesView(id: string, registration: unknown): boolean {
    this.registeredBasesViews[id] = registration;
    return true;
  }
}
