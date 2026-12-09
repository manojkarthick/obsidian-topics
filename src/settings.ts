import { App, PluginSettingTab, Setting } from "obsidian";
import type TopicsPlugin from "./main";

export interface TopicsSettings {
  topicTag: string;
  templatePath: string;
  topicsFolder: string;
}

export const DEFAULT_SETTINGS: TopicsSettings = {
  topicTag: "topic",
  templatePath: "",
  topicsFolder: "",
};

export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, "").trim();
}

export function resolveTopicTag(settings: TopicsSettings): string {
  return normalizeTag(settings.topicTag) || DEFAULT_SETTINGS.topicTag;
}

export class TopicsSettingTab extends PluginSettingTab {
  private plugin: TopicsPlugin;

  constructor(app: App, plugin: TopicsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Topic tag")
      .setDesc("Tag added to new topics and used when creating a Topics Base (without #).")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.topicTag)
          .setValue(this.plugin.settings.topicTag)
          .onChange(async (value) => {
            this.plugin.settings.topicTag = normalizeTag(value);
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Template file")
      .setDesc(
        "Optional vault path to a Markdown note used as the template for new topics. Leave blank for a minimal note.",
      )
      .addText((text) =>
        text
          .setPlaceholder("Templates/Topic.md")
          .setValue(this.plugin.settings.templatePath)
          .onChange(async (value) => {
            this.plugin.settings.templatePath = value.trim();
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Topics folder")
      .setDesc(
        "Optional folder for new topic notes. Leave blank to use Obsidian's default new-note location.",
      )
      .addText((text) =>
        text
          .setPlaceholder("Topics")
          .setValue(this.plugin.settings.topicsFolder)
          .onChange(async (value) => {
            this.plugin.settings.topicsFolder = value.trim();
            await this.plugin.saveSettings();
          }),
      );
  }
}
