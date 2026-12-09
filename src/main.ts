import { BasesAllOptions, Plugin } from "obsidian";
import { TOPICS_VIEW_TYPE, TopicsView } from "./topics-view";

export default class TopicsPlugin extends Plugin {
  override onload(): void {
    this.registerBasesView(TOPICS_VIEW_TYPE, {
      name: "Topics",
      icon: "layers",
      factory: (controller, containerEl) => new TopicsView(controller, containerEl),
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
}
