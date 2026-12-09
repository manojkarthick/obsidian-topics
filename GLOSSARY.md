# Glossary

Shared vocabulary for **Topics** (`obsidian-topics`), an Obsidian plugin that adds a `Topics` custom view to Obsidian Bases. Use these exact terms across code, CSS, UI labels, and documentation.

## Domain Terms

- **Topic**: A high-level project, thread, or theme represented as a single Obsidian note (typically tagged `#topic`). A topic has no required structure, deadlines, tags, or hierarchy—just a title and freeform Markdown.
- **Stack**: The vertical, most-recently-updated list of topics rendered by the `Topics` Bases view. Recently touched topics sit at the top; neglected ones naturally sink toward the bottom.
- **Active**: A topic currently in the active stack (`settled` is `false` or unset).
- **Settled**: A topic removed from the active stack (`settled: true`) without being deleted. Settled topics remain searchable and can return to the active stack any number of times.
- **Settle / Unsettle**: The state toggle between Active and Settled, backed by the boolean frontmatter property `settled` (configurable per view). Settling hides a topic from the Active view; unsettling updates the note and returns it to the top of the Active stack.
- **Bump**: Moving a topic back to the top of the stack. Strictly edit-driven: modifying a note (including unsettling it) updates `file.mtime`, which drives the stack order.
- **Aging**: Subtle visual attenuation applied to cards that have gone untouched longer. Recent topics look crisp and immediate; older untouched topics gently recede so staleness is felt at a glance without adding clutter.
- **Snippet**: A short plain-text excerpt (1–2 lines) derived from a topic note's Markdown body, stripped of YAML frontmatter and Markdown formatting syntax.

## Obsidian Boundaries

- **Base**: The Obsidian `.base` file that owns note selection (filters), `Active` / `Settled` views, sorting (`file.mtime DESC`), toolbar search, and `+ New` note creation.
- **Topics View**: The custom `BasesView` (`type: topics`) registered by `obsidian-topics`. It renders the entries supplied by the Base as a stacked list of cards with snippets, visual aging, and one-click Settle / Unsettle with Undo.
