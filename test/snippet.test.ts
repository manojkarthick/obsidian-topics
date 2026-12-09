import { describe, expect, it } from "vitest";
import { extractSnippet } from "../src/snippet";

describe("extractSnippet", () => {
  it("strips YAML frontmatter and redundant leading title heading", () => {
    const md = [
      "---",
      "tags:",
      "  - topic",
      "settled: false",
      "---",
      "# Project Alpha",
      "",
      "Track milestones for the Q3 migration.",
    ].join("\n");

    expect(extractSnippet(md, "Project Alpha")).toBe("Track milestones for the Q3 migration.");
  });

  it("strips Obsidian callout syntax and converts task checkboxes", () => {
    const md = [
      "> [!INFO] Quick status",
      "> Still waiting on design sign-off.",
      "- [ ] Review RFC",
      "- [x] Share timeline",
    ].join("\n");

    expect(extractSnippet(md)).toBe(
      "Quick status\nStill waiting on design sign-off.\n☐ Review RFC\n☑ Share timeline",
    );
  });

  it("unwraps wikilinks, Markdown links, formatting, and strips embeds and inline tags", () => {
    const md = [
      "See [[Design Doc|the spec]] and [[Roadmap]] plus [PR #42](https://example.com/pr/42).",
      "![[diagram.png]] **Bold**, _italic_, `code`, ~~old~~, ==highlighted== #topic",
    ].join("\n");

    expect(extractSnippet(md)).toBe(
      "See the spec and Roadmap plus PR #42.\nBold, italic, code, old, highlighted",
    );
  });

  it("ignores fenced code blocks and horizontal rules", () => {
    const md = ["---", "```ts", "const x = 1;", "```", "Follow up next week."].join("\n");

    expect(extractSnippet(md)).toBe("Follow up next week.");
  });

  it("returns empty string for notes with only frontmatter", () => {
    const md = "---\ntags: [topic]\n---\n\n";
    expect(extractSnippet(md, "Empty")).toBe("");
  });
});
