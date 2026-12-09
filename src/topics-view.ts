import {
  BasesEntry,
  BasesPropertyId,
  BasesView,
  Keymap,
  Notice,
  QueryController,
  TFile,
  parsePropertyId,
  setIcon,
} from "obsidian";
import { extractSnippet } from "./snippet";
import { computeAgingFactor, formatRelativeAge } from "./time";

export const TOPICS_VIEW_TYPE = "topics";

const DEFAULT_SETTLED_PROPERTY: BasesPropertyId = "note.settled";
const DEFAULT_SNIPPET_LINES = 2;

export class TopicsView extends BasesView {
  type = TOPICS_VIEW_TYPE;

  private rootEl: HTMLElement;
  private renderSeq = 0;
  private onCreateTopic?: () => void;

  constructor(
    controller: QueryController,
    containerEl: HTMLElement,
    onCreateTopic?: () => void,
  ) {
    super(controller);
    this.onCreateTopic = onCreateTopic;
    this.rootEl = containerEl.createDiv({ cls: "topics-view" });
  }

  override onDataUpdated(): void {
    const seq = ++this.renderSeq;
    this.rootEl.empty();

    const groups = this.data.groupedData;
    const totalEntries = this.data.data.length;

    if (totalEntries === 0) {
      const emptyEl = this.rootEl.createDiv({ cls: "topics-empty" });
      emptyEl.createDiv({ text: "No topics here." });
      if (this.onCreateTopic) {
        const btn = emptyEl.createEl("button", {
          cls: "topics-empty-btn",
          text: "New topic",
          attr: { type: "button" },
        });
        btn.addEventListener("click", () => this.onCreateTopic?.());
      }
      return;
    }

    const settledPropId = this.getSettledPropertyId();
    const settledPropName = parsePropertyId(settledPropId).name;
    const snippetLines = this.getSnippetLines();
    const agingEnabled = this.isAgingEnabled();
    const nowMs = Date.now();

    const stackEl = this.rootEl.createDiv({ cls: "topics-stack" });

    for (const group of groups) {
      if (group.entries.length === 0) continue;

      if (group.hasKey() && group.key) {
        const headingEl = stackEl.createDiv({ cls: "topics-group-heading" });
        headingEl.setText(group.key.toString());
      }

      const listEl = stackEl.createDiv({
        cls: "topics-list",
        attr: { role: "list" },
      });

      for (const entry of group.entries) {
        this.renderCard(listEl, entry, {
          settledPropId,
          settledPropName,
          snippetLines,
          agingEnabled,
          nowMs,
          seq,
        });
      }
    }
  }

  private renderCard(
    parentEl: HTMLElement,
    entry: BasesEntry,
    ctx: {
      settledPropId: BasesPropertyId;
      settledPropName: string;
      snippetLines: number;
      agingEnabled: boolean;
      nowMs: number;
      seq: number;
    },
  ): void {
    const file = entry.file;
    const settledVal = entry.getValue(ctx.settledPropId);
    const isSettled = settledVal ? settledVal.isTruthy() : false;
    const age = ctx.agingEnabled && !isSettled ? computeAgingFactor(file.stat.mtime, ctx.nowMs) : 0;

    const cardEl = parentEl.createDiv({
      cls: [
        "topics-card",
        isSettled ? "is-settled" : "is-active",
        age > 0 ? "is-aged" : "",
      ]
        .filter(Boolean)
        .join(" "),
      attr: {
        role: "listitem",
        tabindex: "0",
      },
    });
    cardEl.style.setProperty("--topic-age", age.toFixed(3));

    const headerEl = cardEl.createDiv({ cls: "topics-card-header" });

    const titleEl = headerEl.createDiv({ cls: "topics-card-title" });
    titleEl.setText(file.basename);

    const trailingEl = headerEl.createDiv({ cls: "topics-card-trailing" });

    const actionLabel = isSettled ? "Unsettle" : "Settle";
    const actionBtn = trailingEl.createEl("button", {
      cls: "topics-action-btn",
      attr: {
        type: "button",
        "aria-label": `${actionLabel} ${file.basename}`,
      },
    });
    const iconSpan = actionBtn.createSpan({ cls: "topics-action-icon" });
    setIcon(iconSpan, isSettled ? "rotate-ccw" : "check");
    actionBtn.createSpan({ text: actionLabel });

    actionBtn.addEventListener("click", (evt) => {
      evt.stopPropagation();
      void this.toggleSettled(file, ctx.settledPropName, !isSettled);
    });

    const ageEl = trailingEl.createSpan({
      cls: "topics-card-age",
      attr: { title: new Date(file.stat.mtime).toLocaleString() },
    });
    ageEl.setText(formatRelativeAge(file.stat.mtime, ctx.nowMs));

    if (ctx.snippetLines > 0) {
      const snippetEl = cardEl.createDiv({ cls: "topics-card-snippet" });
      snippetEl.style.setProperty("--topic-snippet-lines", String(ctx.snippetLines));
      void this.loadSnippet(file, snippetEl, ctx.seq);
    }

    cardEl.addEventListener("click", (evt) => {
      if ((evt.target as HTMLElement | null)?.closest(".topics-action-btn")) {
        return;
      }
      void this.openTopic(file, evt);
    });

    cardEl.addEventListener("auxclick", (evt) => {
      if (evt.button !== 1) return;
      evt.preventDefault();
      void this.app.workspace.openLinkText(file.path, "", "tab");
    });

    cardEl.addEventListener("keydown", (evt) => {
      if (evt.target !== cardEl) return;
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        void this.openTopic(file, evt);
      }
    });

    cardEl.addEventListener("mouseover", (evt) => {
      this.app.workspace.trigger("hover-link", {
        event: evt,
        source: "bases",
        hoverParent: this,
        targetEl: cardEl,
        linktext: file.path,
      });
    });
  }

  private async loadSnippet(file: TFile, snippetEl: HTMLElement, seq: number): Promise<void> {
    try {
      const content = await this.app.vault.cachedRead(file);
      if (seq !== this.renderSeq) return;
      const snippet = extractSnippet(content, file.basename);
      if (!snippet) {
        snippetEl.remove();
        return;
      }
      snippetEl.setText(snippet);
    } catch {
      if (seq === this.renderSeq) {
        snippetEl.remove();
      }
    }
  }

  private async openTopic(file: TFile, evt: MouseEvent | KeyboardEvent): Promise<void> {
    const mod = Keymap.isModEvent(evt);
    await this.app.workspace.openLinkText(file.path, "", mod);
  }

  private async toggleSettled(
    file: TFile,
    propName: string,
    nextSettled: boolean,
  ): Promise<void> {
    let previousValue: unknown;
    let hadProperty = false;

    await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
      hadProperty = Object.prototype.hasOwnProperty.call(fm, propName);
      previousValue = fm[propName];
      fm[propName] = nextSettled;
    });

    const frag = document.createDocumentFragment();
    const row = document.createElement("div");
    row.className = "topics-notice";

    const msg = document.createElement("span");
    msg.textContent = `${nextSettled ? "Settled" : "Unsettled"} "${file.basename}"`;
    row.appendChild(msg);

    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "topics-notice-undo";
    undoBtn.textContent = "Undo";
    row.appendChild(undoBtn);
    frag.appendChild(row);

    const notice = new Notice(frag, 6000);
    undoBtn.addEventListener("click", () => {
      notice.hide();
      void this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
        if (hadProperty) {
          fm[propName] = previousValue;
        } else {
          delete fm[propName];
        }
      });
    });
  }

  private getSettledPropertyId(): BasesPropertyId {
    return this.config.getAsPropertyId("settledProperty") ?? DEFAULT_SETTLED_PROPERTY;
  }

  private getSnippetLines(): number {
    const raw = this.config.get("snippetLines");
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return Math.min(3, Math.max(0, Math.round(raw)));
    }
    return DEFAULT_SNIPPET_LINES;
  }

  private isAgingEnabled(): boolean {
    const raw = this.config.get("aging");
    return typeof raw === "boolean" ? raw : true;
  }
}
