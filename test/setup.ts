// Minimal stand-ins for the DOM helpers Obsidian adds to HTMLElement.
interface DomElementInfo {
  cls?: string | string[];
  text?: string;
  attr?: Record<string, string | number | boolean | null>;
}

function applyOpts(el: HTMLElement, opts?: DomElementInfo | string): void {
  if (!opts) return;
  if (typeof opts === "string") {
    el.className = opts;
    return;
  }
  if (opts.cls) {
    const classes = Array.isArray(opts.cls) ? opts.cls : opts.cls.split(/\s+/);
    for (const c of classes) {
      if (c) el.classList.add(c);
    }
  }
  if (opts.text !== undefined) {
    el.textContent = opts.text;
  }
  if (opts.attr) {
    for (const [k, v] of Object.entries(opts.attr)) {
      if (v !== null && v !== false) {
        el.setAttribute(k, String(v));
      }
    }
  }
}

Object.assign(HTMLElement.prototype, {
  addClass(this: HTMLElement, ...classes: string[]) {
    this.classList.add(...classes);
  },
  setText(this: HTMLElement, text: string) {
    this.textContent = text;
  },
  empty(this: HTMLElement) {
    this.replaceChildren();
  },
  createEl<K extends keyof HTMLElementTagNameMap>(
    this: HTMLElement,
    tag: K,
    opts?: DomElementInfo | string,
  ): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    applyOpts(el, opts);
    this.appendChild(el);
    return el;
  },
  createDiv(this: HTMLElement, opts?: DomElementInfo | string): HTMLDivElement {
    return (this as HTMLElement & { createEl: Function }).createEl("div", opts);
  },
  createSpan(this: HTMLElement, opts?: DomElementInfo | string): HTMLSpanElement {
    return (this as HTMLElement & { createEl: Function }).createEl("span", opts);
  },
});
