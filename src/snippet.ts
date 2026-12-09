const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;
const CODE_FENCE_RE = /```[\s\S]*?```/g;
const MAX_SNIPPET_CHARS = 400;

/**
 * Extract a clean plain-text excerpt from raw Markdown note content.
 */
export function extractSnippet(markdown: string, title?: string): string {
  const withoutFrontmatter = markdown.replace(FRONTMATTER_RE, "");
  const withoutCodeBlocks = withoutFrontmatter.replace(CODE_FENCE_RE, "\n");
  const normalizedTitle = title?.trim().toLowerCase();

  const cleanedLines: string[] = [];
  let charCount = 0;

  for (const rawLine of withoutCodeBlocks.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) continue;

    let line = trimmed
      // Convert task markers to compact Unicode checkboxes before stripping list bullets
      .replace(/^[-*+]\s+\[[xX]\]\s+/, "☑ ")
      .replace(/^[-*+]\s+\[\s\]\s+/, "☐ ")
      // Strip heading, blockquote, callout, and list markers
      .replace(/^#{1,6}\s+/, "")
      .replace(/^(?:>\s*)+/, "")
      .replace(/^\[![^\]]+\][+-]?\s*/, "")
      .replace(/^[-*+]\s+/, "")
      .replace(/^\d+\.\s+/, "")
      // Strip embeds like ![[image.png]] and ![alt](url)
      .replace(/!\[\[[^\]]*\]\]/g, "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      // Unwrap wikilinks [[target|alias]] -> alias, [[target]] -> target
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      // Unwrap Markdown links [label](url) -> label
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      // Strip inline formatting delimiters
      .replace(/(`{1,3})([^`]+)\1/g, "$2")
      .replace(/(\*\*|__)(.*?)\1/g, "$2")
      .replace(/(\*|_)(.*?)\1/g, "$2")
      .replace(/~~(.*?)~~/g, "$1")
      .replace(/==(.*?)==/g, "$1")
      // Drop standalone inline tags (e.g. #topic) while preserving numeric refs like #42
      .replace(/(^|\s)#[0-9]*[a-zA-Z/_-][a-zA-Z0-9/_-]*/g, "$1")
      .replace(/\s+/g, " ")
      .trim();

    if (!line) continue;
    // Skip a leading heading/line that merely repeats the note title
    if (cleanedLines.length === 0 && normalizedTitle && line.toLowerCase() === normalizedTitle) {
      continue;
    }

    cleanedLines.push(line);
    charCount += line.length + 1;
    if (charCount >= MAX_SNIPPET_CHARS || cleanedLines.length >= 4) {
      break;
    }
  }

  return cleanedLines.join("\n").trim();
}
