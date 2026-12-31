(() => {
  if (!(document.documentElement instanceof HTMLElement)) return;

  const api = globalThis.browser ?? globalThis.chrome;
  const MARGIN = 8;
  const SELECT_DELAY = 350;
  const AUTO_MAX_CHARS = 1000;

  const CSS = `
    :host { all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important;
      z-index: 2147483647 !important; color-scheme: light dark !important; }
    * { box-sizing: border-box; font-family: -apple-system, system-ui, sans-serif; }
    [hidden] { display: none !important; }
    .icon, .panel { position: fixed; background: light-dark(#fff, #26272b); color: light-dark(#1b1c1f, #f1f1f3);
      border: 1px solid light-dark(#d9dbe0, #44464d); box-shadow: 0 6px 24px rgb(0 0 0 / .2); }
    .icon { width: 30px; height: 30px; padding: 0; border-radius: 8px; cursor: pointer;
      font-size: 14px; font-weight: 700; color: light-dark(#0b5cad, #7ab8ff); }
    .panel { width: min(360px, calc(100vw - 16px)); border-radius: 12px; padding: 12px; font-size: 14px; }
    .row { display: flex; align-items: center; gap: 8px; }
    .source { flex: 1; font-size: 12px; opacity: .7; }
    .result { margin: 10px 0; max-height: min(260px, 45vh); overflow: auto; line-height: 1.5;
      white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    .result.error { color: light-dark(#b3261e, #ffb4ab); }
    button.action, select { font-size: 12px; padding: 5px 9px; border-radius: 7px; cursor: pointer; color: inherit;
      background: light-dark(#f2f3f5, #35373d); border: 1px solid light-dark(#d9dbe0, #4c4f57); }
    button:focus-visible, select:focus-visible { outline: 2px solid #3b8eea; outline-offset: 1px; }
  `;

  let ui = null;
  let selection = null;
  let requestId = 0;
  let selectTimer = 0;
  let textBeforeClick;

  function element(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function buildUi() {
    const host = document.createElement("blok-translate");
    const root = host.attachShadow({ mode: "closed" });
    // Stylesheets added through the CSSOM are not blocked by the page's Content Security Policy.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];

    const icon = element("button", { className: "icon", type: "button", textContent: "ID", title: "Terjemahkan", hidden: true });
    icon.setAttribute("aria-label", "Terjemahkan teks yang diblok");
    const source = element("span", { className: "source" });
    const target = element("select", {}, ...TRANSLATE_LANGUAGES.map(([value, textContent]) => element("option", { value, textContent })));
    target.setAttribute("aria-label", "Bahasa tujuan");
    const close = element("button", { className: "action", type: "button", textContent: "✕" });
    close.setAttribute("aria-label", "Tutup");
    const result = element("div", { className: "result" });
    result.setAttribute("aria-live", "polite");
    const copy = element("button", { className: "action", type: "button", textContent: "Salin" });
    const replace = element("button", { className: "action", type: "button", textContent: "Ganti teks" });
    const panel = element(
      "div",
      { className: "panel", hidden: true },
      element("div", { className: "row" }, source, target, close),
      result,
      element("div", { className: "row" }, copy, replace),
    );
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Hasil terjemahan");
    root.append(icon, panel);

    // Clicking the icon must not clear the selection on the page.
    icon.addEventListener("mousedown", (event) => event.preventDefault());
    // isTrusted: scripts on the page cannot trigger a translation.
    const onClick = (node, action) => node.addEventListener("click", (event) => event.isTrusted && action());
    onClick(icon, () => runTranslation());
    onClick(close, hide);
    onClick(copy, copyResult);
    onClick(replace, replaceSelection);
    target.addEventListener("change", (event) => event.isTrusted && runTranslation(target.value));

    return { host, icon, panel, source, target, result, copy, replace };
  }

  function show(node) {
    ui ??= buildUi();
    if (!ui.host.isConnected) document.documentElement.append(ui.host);
    ui.icon.hidden = node !== "icon";
    ui.panel.hidden = node !== "panel";
    place(ui[node]);
  }

  function hide() {
    requestId++;
    clearTimeout(selectTimer);
    ui?.host.remove();
  }

  function place(node) {
    const { width, height } = node.getBoundingClientRect();
    const { x, y } = selection.anchor;
    const left = Math.min(x, innerWidth - width - MARGIN);
    const below = y + MARGIN;
    const top = below + height + MARGIN > innerHeight ? y - height - 3 * MARGIN : below;
    node.style.left = `${Math.max(MARGIN, left)}px`;
    node.style.top = `${Math.max(MARGIN, Math.min(top, innerHeight - height - MARGIN))}px`;
  }

  function readSelection(pointer) {
    const field = document.activeElement;
    const isTextField = field?.matches?.("textarea, input[type=text], input[type=search], input:not([type])");
    if (isTextField && field.selectionStart !== field.selectionEnd) {
      const { selectionStart: start, selectionEnd: end } = field;
      const raw = field.value.slice(start, end);
      const rect = field.getBoundingClientRect();
      return {
        raw, field, start, end,
        editable: !field.readOnly && !field.disabled,
        anchor: pointer ?? { x: rect.left, y: Math.min(rect.bottom, innerHeight) },
      };
    }

    const current = getSelection();
    if (!current?.rangeCount || current.isCollapsed) return null;
    const range = current.getRangeAt(0).cloneRange();
    const container = range.commonAncestorContainer;
    const parent = container instanceof HTMLElement ? container : container.parentElement;
    const rect = range.getBoundingClientRect();
    return {
      raw: current.toString(), range, rangeText: range.toString(), parent,
      editable: Boolean(parent?.isContentEditable),
      anchor: pointer ?? { x: rect.left, y: rect.bottom },
    };
  }

  async function send(message) {
    try {
      return await api.runtime.sendMessage(message);
    } catch {
      return { error: "Extension baru diperbarui. Muat ulang halaman ini, lalu coba lagi." };
    }
  }

  function languageName(code) {
    try {
      return new Intl.DisplayNames(["id"], { type: "language" }).of(code);
    } catch {
      return code;
    }
  }

  async function runTranslation(target) {
    const id = ++requestId;
    show("panel");
    ui.source.textContent = "";
    ui.result.className = "result";
    ui.result.textContent = "Menerjemahkan…";
    ui.copy.hidden = ui.replace.hidden = true;
    ui.copy.textContent = "Salin";
    ui.target.disabled = true;
    place(ui.panel);

    const response = (await send({ type: "translate", text: selection.raw.trim(), target, pageLanguage: document.documentElement.lang || undefined })) ?? {
      error: "Extension tidak menjawab. Coba lagi.",
    };
    if (id !== requestId) return;

    ui.target.disabled = false;
    if (response.error) {
      ui.result.classList.add("error");
      ui.result.textContent = response.error;
    } else {
      ui.source.textContent = `Dari ${languageName(response.source)}`;
      ui.target.value = response.target;
      ui.result.textContent = response.text;
      ui.copy.hidden = false;
      ui.replace.hidden = !selection.editable;
    }
    place(ui.panel);
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(ui.result.textContent);
      ui.copy.textContent = "Tersalin";
    } catch {
      ui.copy.textContent = "Gagal menyalin";
    }
  }

  function replaceSelection() {
    const { raw, field, start, end, range, rangeText, parent } = selection;
    const [, before, after] = raw.match(/^(\s*)[\s\S]*?(\s*)$/);
    const text = before + ui.result.textContent + after;

    const unchanged = field
      ? field.isConnected && field.value.slice(start, end) === raw
      : parent.isConnected && range.toString() === rangeText;
    if (!unchanged) {
      ui.replace.textContent = "Teks sudah berubah";
      setTimeout(() => (ui.replace.textContent = "Ganti teks"), 1500);
      return;
    }

    if (field) {
      field.focus();
      field.setSelectionRange(start, end);
    } else {
      parent.closest("[contenteditable]")?.focus();
      const current = getSelection();
      current.removeAllRanges();
      current.addRange(range);
    }
    // execCommand keeps undo (Cmd+Z) working and notifies frameworks such as React.
    if (!document.execCommand("insertText", false, text) && field) {
      field.setRangeText(text, start, end, "end");
      field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
    }
    hide();
  }

  const isOwnEvent = (event) => ui && event.composedPath().includes(ui.host);

  document.addEventListener("mousedown", (event) => {
    if (isOwnEvent(event)) return;
    hide();
    textBeforeClick = readSelection()?.raw;
  }, true);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); }, true);
  addEventListener("scroll", () => { if (ui && !ui.icon.hidden) hide(); }, { passive: true });

  document.addEventListener("mouseup", (event) => {
    if (!event.isTrusted || event.button !== 0 || isOwnEvent(event)) return;
    const pointer = { x: event.clientX, y: event.clientY };
    // This delay keeps double and triple clicks from sending two translations.
    clearTimeout(selectTimer);
    selectTimer = setTimeout(() => handleSelection(pointer), SELECT_DELAY);
  }, true);

  async function handleSelection(pointer) {
    const id = requestId;
    const { onSelect } = await api.storage.local.get({ onSelect: "auto" });
    if (id !== requestId || onSelect === "off") return;
    const found = readSelection(pointer);
    // A plain click that leaves the selection unchanged must not translate again.
    if (!found || found.raw === textBeforeClick || !/\p{L}/u.test(found.raw)) return;
    selection = found;
    // Text in editable fields is often selected just to edit it. Long text takes several seconds.
    const translateNow = onSelect === "auto" && !found.editable && found.raw.length <= AUTO_MAX_CHARS;
    if (translateNow) runTranslation();
    else show("icon");
  }

  api.runtime.onMessage.addListener((message) => {
    if (message?.type !== "translate-selection" || !document.hasFocus()) return;
    const found = readSelection();
    if (!found?.raw.trim()) return;
    selection = found;
    runTranslation();
  });
})();
