const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);
const DEFAULTS = { target: "id", second: "en", onSelect: "auto" };

for (const id of ["target", "second"]) {
  $(id).append(...TRANSLATE_LANGUAGES.map(([value, name]) => new Option(name, value)));
}

api.storage.local.get(DEFAULTS).then((settings) => {
  for (const id of Object.keys(DEFAULTS)) $(id).value = settings[id];
});

$("form").addEventListener("change", async (event) => {
  await api.storage.local.set({ [event.target.id]: event.target.value });
  $("status").textContent = "Tersimpan.";
});
