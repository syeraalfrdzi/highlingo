const api = globalThis.browser ?? globalThis.chrome;

// Apple Translation handles about 270 characters per second, and other requests wait in line.
const MAX_CHARS = 4000;
const DEFAULTS = { target: "id", second: "en" };

async function translate({ text, target, pageLanguage }) {
  if (text.length > MAX_CHARS) {
    return { error: `The text is too long (at most ${MAX_CHARS.toLocaleString("en-US")} characters).` };
  }
  const settings = await api.storage.local.get(DEFAULTS);
  // Safari ignores the application name and always calls the containing app.
  return api.runtime.sendNativeMessage("application.id", {
    text,
    pageLanguage,
    target: target ?? settings.target,
    // The second language only applies when the user did not pick a language.
    ...(!target && { second: settings.second }),
  });
}

api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "translate") return false;
  translate(message).then(sendResponse, (error) => {
    console.error(error);
    sendResponse({ error: "The Blok Translate app did not respond. Try again." });
  });
  return true;
});

api.action.onClicked.addListener(() => api.runtime.openOptionsPage());

api.commands.onCommand.addListener(async (command) => {
  if (command !== "translate-selection") return;
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  // Pages without the content script, such as Safari's start page, do not answer.
  if (tab) await api.tabs.sendMessage(tab.id, { type: "translate-selection" }).catch(() => {});
});
