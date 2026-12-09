import { BasesAllOptions, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, TopicsSettingTab, TopicsSettings } from "./settings";
import { NewTopicModal, createTopicNote, createTopicsBaseFile } from "./topic-creator";
import { TOPICS_VIEW_TYPE, TopicsView } from "./topics-view";

export default class TopicsPlugin extends Plugin {
  settings: TopicsSettings = { ...DEFAULT_SETTINGS };

  override async onload(): Promise<void> {
    await this.loadSettings();

    this.addSettingTab(new TopicsSettingTab(this.app, this));

    this.addCommand({
      id: "create-topic",
      name: "Create new topic",
      callback: () => this.promptCreateTopic(),
    });

    this.addCommand({
      id: "create-topics-base",
      name: "Create Topics Base",
      callback: () => {
        void createTopicsBaseFile(this.app, this.settings);
      },
    });

    this.registerBasesView(TOPICS_VIEW_TYPE, {
      name: "Topics",
      icon: "layers",
      factory: (controller, containerEl) =>
        new TopicsView(controller, containerEl, () => this.promptCreateTopic()),
      options: (): BasesAllOptions[] => [
        {
          type: "property",
          key: "settledProperty",
          displayName: "Settled property",
          default: "note.settled",
          filter: (prop) => prop.startsWith("note."),
        },
        {
          type: "slider",
          key: "snippetLines",
          displayName: "Snippet lines",
          default: 2,
          min: 0,
          max: 3,
          step: 1,
        },
        {
          type: "toggle",
          key: "aging",
          displayName: "Visual aging",
          default: true,
        },
      ],
    });
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<TopicsSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  promptCreateTopic(): void {
    new NewTopicModal(this.app, async (title) => {
      await createTopicNote(this.app, this.settings, title);
    }).open();
  }
}
