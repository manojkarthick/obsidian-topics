import { beforeEach, describe, expect, it, vi } from "vitest";
import { TFile, notices } from "obsidian";
import { DEFAULT_SETTINGS, normalizeTag, resolveTopicTag } from "../src/settings";
import {
  buildTopicsBaseYaml,
  createTopicNote,
  createTopicsBaseFile,
  ensureTopicFrontmatter,
} from "../src/topic-creator";

function createMockApp(options: {
  files?: Record<string, string>;
  frontmatter?: Record<string, Record<string, unknown>>;
  defaultFolder?: string;
} = {}) {
  const files = new Map<string, TFile>();
  const contents = new Map<string, string>();
  const folders = new Set<string>();
  const frontmatter = options.frontmatter ?? {};

  for (const [path, body] of Object.entries(options.files ?? {})) {
    files.set(path, new TFile(path));
    contents.set(path, body);
  }

  const openFile = vi.fn(async () => {});

  const app = {
    vault: {
      getAbstractFileByPath: vi.fn((path: string) => {
        if (files.has(path)) return files.get(path)!;
        if (folders.has(path)) return { path };
        return null;
      }),
      read: vi.fn(async (file: TFile) => contents.get(file.path) ?? ""),
      create: vi.fn(async (path: string, data: string) => {
        const file = new TFile(path);
        files.set(path, file);
        contents.set(path, data);
        return file;
      }),
      createFolder: vi.fn(async (path: string) => {
        folders.add(path);
      }),
    },
    fileManager: {
      getNewFileParent: vi.fn(() => ({ path: options.defaultFolder ?? "" })),
      processFrontMatter: vi.fn(
        async (file: TFile, fn: (fm: Record<string, unknown>) => void) => {
          const fm = frontmatter[file.path] ?? (frontmatter[file.path] = {});
          fn(fm);
        },
      ),
    },
    workspace: {
      getLeaf: vi.fn(() => ({ openFile })),
    },
  };

  return { app, files, contents, folders, frontmatter, openFile };
}

beforeEach(() => {
  notices.length = 0;
});

describe("settings tag normalization", () => {
  it("strips leading hashes and whitespace and falls back to default", () => {
    expect(normalizeTag("  #project  ")).toBe("project");
    expect(normalizeTag("###area/work")).toBe("area/work");
    expect(resolveTopicTag({ ...DEFAULT_SETTINGS, topicTag: "" })).toBe("topic");
    expect(resolveTopicTag({ ...DEFAULT_SETTINGS, topicTag: "#thread" })).toBe("thread");
  });
});

describe("ensureTopicFrontmatter", () => {
  it("adds configured tag and settled: false without duplicating existing tags", () => {
    const empty: Record<string, unknown> = {};
    ensureTopicFrontmatter(empty, "thread");
    expect(empty).toEqual({ tags: ["thread"], settled: false });

    const withArray: Record<string, unknown> = { tags: ["work", "#Thread"], settled: true };
    ensureTopicFrontmatter(withArray, "thread");
    expect(withArray).toEqual({ tags: ["work", "#Thread"], settled: true });

    const withString: Record<string, unknown> = { tags: "work" };
    ensureTopicFrontmatter(withString, "thread");
    expect(withString).toEqual({ tags: ["work", "thread"], settled: false });
  });
});

describe("buildTopicsBaseYaml", () => {
  it("uses the configured tag and excludes a configured template file", () => {
    const basic = buildTopicsBaseYaml("thread");
    expect(basic).toContain('file.hasTag("thread")');
    expect(basic).not.toContain("file.path !=");

    const withTemplate = buildTopicsBaseYaml("thread", "Templates/Topic");
    expect(withTemplate).toContain('file.hasTag("thread")');
    expect(withTemplate).toContain('file.path != "Templates/Topic.md"');
  });
});

describe("createTopicNote", () => {
  it("creates a minimal note with the configured tag when no template is set", async () => {
    const { app, contents, frontmatter, openFile } = createMockApp({ defaultFolder: "Inbox" });

    const file = await createTopicNote(
      app as never,
      { topicTag: "thread", templatePath: "", topicsFolder: "" },
      "Q4 Roadmap",
    );

    expect(file?.path).toBe("Inbox/Q4 Roadmap.md");
    expect(contents.get("Inbox/Q4 Roadmap.md")).toBe("");
    expect(frontmatter["Inbox/Q4 Roadmap.md"]).toEqual({ tags: ["thread"], settled: false });
    expect(openFile).toHaveBeenCalledWith(file);
  });

  it("uses the configured template file and creates the target folder if missing", async () => {
    const { app, contents, folders, frontmatter } = createMockApp({
      files: {
        "Templates/Topic.md": "## Context\n\n## Next steps\n",
        "Topics/Migration.md": "existing",
      },
      frontmatter: {
        "Topics/Migration 2.md": { tags: ["work"] },
      },
    });

    const file = await createTopicNote(
      app as never,
      { topicTag: "project", templatePath: "Templates/Topic", topicsFolder: "Topics" },
      "Migration",
    );

    expect(folders.has("Topics")).toBe(true);
    expect(file?.path).toBe("Topics/Migration 2.md");
    expect(contents.get("Topics/Migration 2.md")).toBe("## Context\n\n## Next steps\n");
    expect(frontmatter["Topics/Migration 2.md"]).toEqual({
      tags: ["work", "project"],
      settled: false,
    });
  });

  it("aborts with a notice if the configured template file does not exist", async () => {
    const { app } = createMockApp();

    const file = await createTopicNote(
      app as never,
      { topicTag: "topic", templatePath: "Templates/Missing.md", topicsFolder: "" },
      "Broken",
    );

    expect(file).toBeNull();
    expect(app.vault.create).not.toHaveBeenCalled();
    expect(notices).toHaveLength(1);
    expect(notices[0]?.message).toContain("Template file not found");
  });
});

describe("createTopicsBaseFile", () => {
  it("creates a .base file filtered by the configured tag", async () => {
    const { app, contents, openFile } = createMockApp();

    const file = await createTopicsBaseFile(app as never, {
      topicTag: "project",
      templatePath: "Templates/Topic.md",
      topicsFolder: "",
    });

    expect(file.path).toBe("Topics.base");
    expect(contents.get("Topics.base")).toContain('file.hasTag("project")');
    expect(contents.get("Topics.base")).toContain('file.path != "Templates/Topic.md"');
    expect(openFile).toHaveBeenCalledWith(file);
  });
});
