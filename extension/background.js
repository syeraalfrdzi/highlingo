const api = globalThis.browser ?? globalThis.chrome;

// Apple Translation memproses sekitar 270 karakter per detik, dan permintaan lain ikut antre.
const MAX_CHARS = 4000;
const DEFAULTS = { target: "id", second: "en" };

async function translate({ text, target, pageLanguage }) {
  if (text.length > MAX_CHARS) {
    return { error: `Teks terlalu panjang (maksimal ${MAX_CHARS.toLocaleString("id-ID")} karakter).` };
  }
  const settings = await api.storage.local.get(DEFAULTS);
  // Safari mengabaikan nama aplikasi dan selalu memanggil aplikasi pembungkusnya.
  return api.runtime.sendNativeMessage("application.id", {
    text,
    pageLanguage,
    target: target ?? settings.target,
    // Bahasa kedua hanya berlaku kalau pengguna tidak memilih bahasa sendiri.
    ...(!target && { second: settings.second }),
  });
}

api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "translate") return false;
  translate(message).then(sendResponse, (error) => {
    console.error(error);
    sendResponse({ error: "Aplikasi Blok Translate tidak menjawab. Coba lagi." });
  });
  return true;
});

api.action.onClicked.addListener(() => api.runtime.openOptionsPage());

api.commands.onCommand.addListener(async (command) => {
  if (command !== "translate-selection") return;
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  // Halaman tanpa content script (misalnya halaman awal Safari) tidak menjawab.
  if (tab) await api.tabs.sendMessage(tab.id, { type: "translate-selection" }).catch(() => {});
});
