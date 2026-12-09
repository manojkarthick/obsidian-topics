import { App, Modal, Notice, TFile, normalizePath } from "obsidian";
import { TopicsSettings, resolveTopicTag } from "./settings";

const INVALID_FILENAME_RE = /[\\/:*?"<>|]/g;

export function sanitizeFileName(title: string): string {
  return title.replace(INVALID_FILENAME_RE, " ").replace(/\s+/g, " ").trim();
}

export function resolveTemplateFile(app: App, rawPath: string): TFile | null {
  const trimmed = rawPath.trim();
  if (!trimmed) return null;

  const normalized = normalizePath(trimmed);
  const direct = app.vault.getAbstractFileByPath(normalized);
  if (direct instanceof TFile) return direct;

  if (!normalized.toLowerCase().endsWith(".md")) {
    const withExt = app.vault.getAbstractFileByPath(`${normalized}.md`);
    if (withExt instanceof TFile) return withExt;
  }

  return null;
}

export function ensureTopicFrontmatter(fm: Record<string, unknown>, tag: string): void {
  const normalizedTarget = tag.toLowerCase();
  const existing = fm.tags;

  if (Array.isArray(existing)) {
    const hasTag = existing.some(
      (item) => typeof item === "string" && item.replace(/^#+/, "").toLowerCase() === normalizedTarget,
    );
    if (!hasTag) {
      fm.tags = [...existing, tag];
    }
  } else if (typeof existing === "string" && existing.trim()) {
    const parts = existing
      .split(/[\s,]+/)
      .map((part) => part.replace(/^#+/, "").trim())
      .filter(Boolean);
    const hasTag = parts.some((part) => part.toLowerCase() === normalizedTarget);
    fm.tags = hasTag ? parts : [...parts, tag];
  } else {
    fm.tags = [tag];
  }

  if (!Object.prototype.hasOwnProperty.call(fm, "settled")) {
    fm.settled = false;
  }
}

export function buildTopicsBaseYaml(tag: string, templatePath?: string): string {
  const filterLines = [`    - file.hasTag(${JSON.stringify(tag)})`];
  const trimmedTemplate = templatePath?.trim();
  if (trimmedTemplate) {
    const normalized = normalizePath(trimmedTemplate);
    const fullPath = normalized.toLowerCase().endsWith(".md") ? normalized : `${normalized}.md`;
    filterLines.push(`    - file.path != ${JSON.stringify(fullPath)}`);
  }

  return [
    "filters:",
    "  and:",
    ...filterLines,
    "",
    "views:",
    "  - type: topics",
    "    name: Active",
    "    filters: settled != true",
    "    sort:",
    "      - property: file.mtime",
    "        direction: DESC",
    "  - type: topics",
    "    name: Settled",
    "    filters: settled == true",
    "    sort:",
    "      - property: file.mtime",
    "        direction: DESC",
    "",
  ].join("\n");
}

function joinVaultPath(folder: string, fileName: string): string {
  const cleanFolder = folder.trim() ? normalizePath(folder.trim()) : "";
  if (!cleanFolder || cleanFolder === "/") return fileName;
  return normalizePath(`${cleanFolder}/${fileName}`);
}

function resolveUniquePath(app: App, folder: string, baseName: string, ext: string): string {
  let candidate = joinVaultPath(folder, `${baseName}.${ext}`);
  let suffix = 2;
  while (app.vault.getAbstractFileByPath(candidate)) {
    candidate = joinVaultPath(folder, `${baseName} ${suffix}.${ext}`);
    suffix += 1;
  }
  return candidate;
}

async function ensureFolderExists(app: App, folder: string): Promise<void> {
  const clean = normalizePath(folder.trim());
  if (!clean || clean === "/") return;
  if (!app.vault.getAbstractFileByPath(clean)) {
    await app.vault.createFolder(clean);
  }
}

export async function createTopicNote(
  app: App,
  settings: TopicsSettings,
  rawTitle: string,
): Promise<TFile | null> {
  const title = sanitizeFileName(rawTitle);
  if (!title) {
    new Notice("Enter a topic title.");
    return null;
  }

  let initialContent = "";
  const templatePath = settings.templatePath.trim();
  if (templatePath) {
    const templateFile = resolveTemplateFile(app, templatePath);
    if (!templateFile) {
      new Notice(`Template file not found: ${templatePath}`);
      return null;
    }
    initialContent = await app.vault.read(templateFile);
  }

  const configuredFolder = settings.topicsFolder.trim();
  let targetFolder = "";
  if (configuredFolder) {
    await ensureFolderExists(app, configuredFolder);
    targetFolder = configuredFolder;
  } else {
    targetFolder = app.fileManager.getNewFileParent("").path;
  }

  const filePath = resolveUniquePath(app, targetFolder, title, "md");
  const file = await app.vault.create(filePath, initialContent);

  const tag = resolveTopicTag(settings);
  await app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
    ensureTopicFrontmatter(fm, tag);
  });

  await app.workspace.getLeaf(false).openFile(file);
  return file;
}

export async function createTopicsBaseFile(app: App, settings: TopicsSettings): Promise<TFile> {
  const tag = resolveTopicTag(settings);
  const yaml = buildTopicsBaseYaml(tag, settings.templatePath);
  const parentFolder = app.fileManager.getNewFileParent("").path;
  const filePath = resolveUniquePath(app, parentFolder, "Topics", "base");
  const file = await app.vault.create(filePath, yaml);
  await app.workspace.getLeaf(false).openFile(file);
  return file;
}

export class NewTopicModal extends Modal {
  private onSubmit: (title: string) => void | Promise<void>;

  constructor(app: App, onSubmit: (title: string) => void | Promise<void>) {
    super(app);
    this.onSubmit = onSubmit;
  }

  override onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "New topic" });

    const form = contentEl.createEl("form", { cls: "topics-modal-form" });
    const input = form.createEl("input", {
      type: "text",
      cls: "topics-modal-input",
      attr: { placeholder: "Topic title", "aria-label": "Topic title" },
    });

    const actions = form.createDiv({ cls: "topics-modal-actions" });
    const createBtn = actions.createEl("button", {
      text: "Create",
      cls: "mod-cta",
      attr: { type: "submit" },
    });

    form.addEventListener("submit", (evt) => {
      evt.preventDefault();
      const title = input.value.trim();
      if (!title) return;
      createBtn.disabled = true;
      this.close();
      void this.onSubmit(title);
    });

    input.focus();
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}
