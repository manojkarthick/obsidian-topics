# Topics

A low-friction, MRU stack view for [Obsidian Bases](https://help.obsidian.md/bases).

Keep track of big-picture projects and threads without folders, deadlines, or tags beyond `#topic`. Recently edited topics sit at the top of the stack; untouched ones gradually recede toward the bottom until you settle them.

## Usage

Create a `.base` file with `Active` and `Settled` views using `type: topics`:

```yaml
filters:
  and:
    - file.hasTag("topic")
    - not:
        - file.inFolder("Templates")

views:
  - type: topics
    name: Active
    filters: settled != true
    sort:
      - property: file.mtime
        direction: DESC
  - type: topics
    name: Settled
    filters: settled == true
    sort:
      - property: file.mtime
        direction: DESC
```

- Run **Topics: Create Topics Base** to scaffold a `.base` file using your configured tag, or create one manually.
- Run **Topics: Create new topic** (or tag any note with your configured topic tag, `#topic` by default) to add a note to the **Active** stack.
- Editing a note updates its modified time (`file.mtime`) and bumps it back to the top.
- Click a card to open the note (`Cmd/Ctrl+Click` or middle-click for a new tab).
- Hover a card and click **Settle** to move it out of the active stack (with an **Undo** notice), or **Unsettle** from the **Settled** view to return it to the top.
- Configure **Topic tag**, **Template file**, and **Topics folder** in **Settings → Topics**, and **Settled property**, **Snippet lines**, and **Visual aging** from the Bases view options menu.

The plugin uses only Obsidian's public API. See [GLOSSARY.md](GLOSSARY.md) for the domain vocabulary.

## Install with BRAT

1. Install [BRAT](https://tfthacker.com/BRAT) from Community plugins.
2. Run **BRAT: Add a beta plugin for testing** and enter `manojkarthick/obsidian-topics`.
3. Turn on **Topics** in Community plugins.

## Development

```bash
pnpm install
pnpm test
pnpm build
make link VAULT_DIR=/path/to/your/vault
```

## Release

Update `version` in `manifest.json` and `package.json`, add the version to `versions.json`, then push a tag with the same name (for example `0.1.0`, with no `v` prefix). The workflow runs tests, builds the plugin, attests build provenance, and attaches `main.js`, `manifest.json`, and `styles.css` to a GitHub release.
