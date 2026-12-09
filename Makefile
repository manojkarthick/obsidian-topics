PLUGIN_ID := obsidian-topics
VAULT_DIR ?=

.PHONY: install-deps build dev typecheck test link reload

install-deps:
	pnpm install

build:
	pnpm run build

dev:
	pnpm run dev

typecheck:
	pnpm run typecheck

test:
	pnpm test

link: build
	@if [ -z "$(VAULT_DIR)" ]; then \
		echo "Error: set VAULT_DIR=/path/to/your/vault"; \
		exit 1; \
	fi
	@mkdir -p "$(VAULT_DIR)/.obsidian/plugins/$(PLUGIN_ID)"
	@ln -sfn "$(CURDIR)/main.js" "$(VAULT_DIR)/.obsidian/plugins/$(PLUGIN_ID)/main.js"
	@ln -sfn "$(CURDIR)/manifest.json" "$(VAULT_DIR)/.obsidian/plugins/$(PLUGIN_ID)/manifest.json"
	@ln -sfn "$(CURDIR)/styles.css" "$(VAULT_DIR)/.obsidian/plugins/$(PLUGIN_ID)/styles.css"
	@echo "Linked $(PLUGIN_ID) into $(VAULT_DIR)/.obsidian/plugins/$(PLUGIN_ID)"

reload:
	obsidian plugin:reload id=$(PLUGIN_ID)
