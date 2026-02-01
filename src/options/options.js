const DEFAULTS = {
  openaiApiKey: "",
  model: "gpt-4.1-mini",
  temperature: 0.7,
  language: "English",
  maxWords: 180,
  profile: "",
  extraInstructions: "Keep it concise, ask 2 smart questions, and include a short plan."
};

const $ = (id) => document.getElementById(id);

const els = {
  openaiApiKey: $("openaiApiKey"),
  model: $("model"),
  temperature: $("temperature"),
  language: $("language"),
  maxWords: $("maxWords"),
  profile: $("profile"),
  extraInstructions: $("extraInstructions"),
  save: $("save"),
  reset: $("reset"),
  status: $("status")
};

function setStatus(msg, kind = "info") {
  els.status.textContent = msg || "";
  els.status.style.color =
    kind === "error" ? "rgba(239,68,68,0.95)" : "rgba(169,184,214,0.95)";
}

function normalizeNumber(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

async function load() {
  const stored = await chrome.storage.sync.get(Object.keys(DEFAULTS));
  const s = { ...DEFAULTS, ...stored };

  els.openaiApiKey.value = s.openaiApiKey || "";
  els.model.value = s.model || DEFAULTS.model;
  els.temperature.value = String(normalizeNumber(s.temperature, DEFAULTS.temperature));
  els.language.value = s.language || DEFAULTS.language;
  els.maxWords.value = String(normalizeNumber(s.maxWords, DEFAULTS.maxWords));
  els.profile.value = s.profile || "";
  els.extraInstructions.value = s.extraInstructions || "";
}

async function save() {
  const payload = {
    openaiApiKey: (els.openaiApiKey.value || "").trim(),
    model: (els.model.value || DEFAULTS.model).trim(),
    temperature: Math.max(0, Math.min(2, normalizeNumber(els.temperature.value, DEFAULTS.temperature))),
    language: (els.language.value || DEFAULTS.language).trim(),
    maxWords: Math.max(80, normalizeNumber(els.maxWords.value, DEFAULTS.maxWords)),
    profile: (els.profile.value || "").trim(),
    extraInstructions: (els.extraInstructions.value || "").trim()
  };

  await chrome.storage.sync.set(payload);
  setStatus("Saved.");
}

async function reset() {
  await chrome.storage.sync.set(DEFAULTS);
  await load();
  setStatus("Reset to defaults.");
}

els.save.addEventListener("click", async () => {
  try {
    await save();
  } catch (e) {
    setStatus(String(e?.message || e), "error");
  }
});

els.reset.addEventListener("click", async () => {
  try {
    await reset();
  } catch (e) {
    setStatus(String(e?.message || e), "error");
  }
});

load().catch((e) => setStatus(String(e?.message || e), "error"));

