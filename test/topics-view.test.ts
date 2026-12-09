import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BasesEntry,
  BasesEntryGroup,
  BasesQueryResult,
  BasesViewConfig,
  TFile,
  Value,
  notices,
  type MockApp,
} from "obsidian";
import TopicsPlugin from "../src/main";
import { TOPICS_VIEW_TYPE, TopicsView } from "../src/topics-view";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function createHarness(
  entries: BasesEntry[],
  options: {
    contents?: Record<string, string>;
    frontmatter?: Record<string, Record<string, unknown>>;
    config?: Record<string, unknown>;
    groups?: BasesEntryGroup[];
  } = {},
) {
  const contents = options.contents ?? {};
  const frontmatter = options.frontmatter ?? {};
  const openLinkText = vi.fn(async () => {});
  const trigger = vi.fn();

  const app: MockApp = {
    vault: {
      cachedRead: vi.fn(async (file: TFile) => contents[file.path] ?? ""),
    },
    workspace: {
      openLinkText,
      trigger,
    },
    fileManager: {
      processFrontMatter: vi.fn(async (file, fn) => {
        const fm = frontmatter[file.path] ?? (frontmatter[file.path] = {});
        fn(fm);
      }),
    },
  };

  const containerEl = document.createElement("div");
  document.body.appendChild(containerEl);

  const queryResult = new BasesQueryResult(entries, options.groups ?? [new BasesEntryGroup(entries)]);
  const config = new BasesViewConfig(options.config);
  const view = new TopicsView({ app, config, data: queryResult }, containerEl);
  view.onDataUpdated();

  return { app, view, containerEl, openLinkText, frontmatter };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  notices.length = 0;
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("TopicsPlugin", () => {
  it("registers the topics Bases view, settings tab, and commands", async () => {
    const plugin = new TopicsPlugin({} as never);
    await plugin.onload();
    expect(plugin.registeredBasesViews[TOPICS_VIEW_TYPE]).toBeDefined();
    expect(plugin.registeredCommands["create-topic"]).toBeDefined();
    expect(plugin.registeredCommands["create-topics-base"]).toBeDefined();
    expect(plugin.settingTabs).toHaveLength(1);
  });
});

describe("TopicsView", () => {
  it("renders an empty state when there are no topics", () => {
    const { containerEl } = createHarness([]);
    expect(containerEl.querySelector(".topics-empty")?.textContent).toBe("No topics here.");
  });

  it("renders cards with snippets, relative age, and visual aging", async () => {
    const now = Date.now();
    const fresh = new TFile("Fresh Topic.md", { mtime: now - 5 * 60_000 });
    const old = new TFile("Old Topic.md", { mtime: now - 30 * DAY });

    const { containerEl } = createHarness(
      [
        new BasesEntry(fresh, { "note.settled": false }),
        new BasesEntry(old, { "note.settled": false }),
      ],
      {
        contents: {
          "Fresh Topic.md": "---\ntags: [topic]\n---\nFresh notes here.",
          "Old Topic.md": "Notes from last month.",
        },
      },
    );

    await flush();

    const cards = containerEl.querySelectorAll<HTMLElement>(".topics-card");
    expect(cards).toHaveLength(2);
    expect(cards[0]?.querySelector(".topics-card-title")?.textContent).toBe("Fresh Topic");
    expect(cards[0]?.querySelector(".topics-card-snippet")?.textContent).toBe("Fresh notes here.");
    expect(Number(cards[0]?.style.getPropertyValue("--topic-age"))).toBe(0);

    expect(cards[1]?.classList.contains("is-aged")).toBe(true);
    expect(Number(cards[1]?.style.getPropertyValue("--topic-age"))).toBeGreaterThan(0.5);
  });

  it("omits snippets when snippetLines is 0 and skips aging when disabled", () => {
    const old = new TFile("Old Topic.md", { mtime: Date.now() - 30 * DAY });
    const { containerEl } = createHarness([new BasesEntry(old, { "note.settled": false })], {
      config: { snippetLines: 0, aging: false },
    });

    const card = containerEl.querySelector<HTMLElement>(".topics-card");
    expect(card?.querySelector(".topics-card-snippet")).toBeNull();
    expect(card?.classList.contains("is-aged")).toBe(false);
    expect(Number(card?.style.getPropertyValue("--topic-age"))).toBe(0);
  });

  it("opens a topic on click and in a new tab on Cmd+Click", () => {
    const file = new TFile("Folder/My Topic.md");
    const { containerEl, openLinkText } = createHarness([new BasesEntry(file)]);

    const card = containerEl.querySelector<HTMLElement>(".topics-card")!;
    card.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(openLinkText).toHaveBeenLastCalledWith("Folder/My Topic.md", "", false);

    card.dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
    expect(openLinkText).toHaveBeenLastCalledWith("Folder/My Topic.md", "", true);
  });

  it("settles an active topic without opening it and supports Undo", async () => {
    const file = new TFile("Migrate DB.md");
    const { containerEl, openLinkText, frontmatter } = createHarness(
      [new BasesEntry(file, { "note.settled": false })],
      { frontmatter: { "Migrate DB.md": { settled: false } } },
    );

    const btn = containerEl.querySelector<HTMLButtonElement>(".topics-action-btn")!;
    expect(btn.textContent).toContain("Settle");

    btn.click();
    await flush();

    expect(openLinkText).not.toHaveBeenCalled();
    expect(frontmatter["Migrate DB.md"]?.settled).toBe(true);
    expect(notices).toHaveLength(1);

    const frag = notices[0]!.message as DocumentFragment;
    const undoBtn = frag.querySelector<HTMLButtonElement>(".topics-notice-undo")!;
    undoBtn.click();
    await flush();

    expect(notices[0]!.hidden).toBe(true);
    expect(frontmatter["Migrate DB.md"]?.settled).toBe(false);
  });

  it("unsettles a settled topic and deletes property on Undo if it was originally absent", async () => {
    const activeWithoutProp = new TFile("New Idea.md");
    const settled = new TFile("Done Thing.md");

    const { containerEl, frontmatter } = createHarness(
      [
        new BasesEntry(activeWithoutProp, {}),
        new BasesEntry(settled, { "note.settled": true }),
      ],
      {
        frontmatter: {
          "New Idea.md": {},
          "Done Thing.md": { settled: true },
        },
      },
    );

    const buttons = containerEl.querySelectorAll<HTMLButtonElement>(".topics-action-btn");
    // Settle a note that had no settled property, then undo -> property removed cleanly
    buttons[0]!.click();
    await flush();
    expect(frontmatter["New Idea.md"]?.settled).toBe(true);
    (notices[0]!.message as DocumentFragment)
      .querySelector<HTMLButtonElement>(".topics-notice-undo")!
      .click();
    await flush();
    expect("settled" in (frontmatter["New Idea.md"] ?? {})).toBe(false);

    // Unsettle a settled topic -> settled becomes false
    expect(buttons[1]!.textContent).toContain("Unsettle");
    buttons[1]!.click();
    await flush();
    expect(frontmatter["Done Thing.md"]?.settled).toBe(false);
  });

  it("renders group headings when groupedData has keys", () => {
    const file = new TFile("Grouped Topic.md");
    const entry = new BasesEntry(file);
    const { containerEl } = createHarness([entry], {
      groups: [new BasesEntryGroup([entry], new Value("Work"))],
    });

    expect(containerEl.querySelector(".topics-group-heading")?.textContent).toBe("Work");
  });
});
