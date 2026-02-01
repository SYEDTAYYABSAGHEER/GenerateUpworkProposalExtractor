async function getSettings() {
  const defaults = {
    openaiApiKey: "",
    model: "gpt-4.1-mini",
    temperature: 0.7,
    language: "English",
    maxWords: 180,
    profile: "",
    extraInstructions: ""
  };
  const s = await chrome.storage.sync.get(Object.keys(defaults));
  return { ...defaults, ...s };
}

function buildPrompt({ job, settings }) {
  const maxWords = Math.max(80, Number(settings.maxWords) || 180);
  const language = (settings.language || "English").trim();

  const system = `You are an expert Upwork proposal writer.
Write proposals that are specific, credible, and friendly.
Do not fabricate experience. If a detail is missing, either omit it or ask a question.
Output plain text (no markdown headers).`;

  const user = `Job title:
${job.title || ""}

Job description:
${job.description || ""}

Job URL:
${job.url || ""}

My profile / skills (use only if relevant):
${settings.profile || ""}

Constraints:
- Language: ${language}
- Max length: ~${maxWords} words
- Include: a quick understanding of the job, 2-3 bullet points of approach, 2 smart questions, and a clear call-to-action.
- Keep it natural (not overly salesy).

Extra instructions:
${settings.extraInstructions || ""}`.trim();

  return { system, user };
}

async function callOpenAI({ apiKey, model, temperature, prompt }) {
  // Uses OpenAI Chat Completions for broad compatibility in extensions.
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user }
      ]
    })
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(
      `OpenAI request failed (${resp.status}). ${text || resp.statusText}`
    );
  }

  const json = await resp.json();
  const proposal = json?.choices?.[0]?.message?.content?.trim?.() || "";
  return proposal;
}

async function setToolbarIconFromSvg() {
  try {
    const svgUrl = chrome.runtime.getURL("src/assets/logo.svg");
    const svgText = await (await fetch(svgUrl)).text();
    const blob = new Blob([svgText], { type: "image/svg+xml" });

    // Some Chromium builds can fail to decode SVG in createImageBitmap; if that
    // happens, we just keep the default extension icon.
    const bitmap = await createImageBitmap(blob);

    async function raster(size) {
      const canvas = new OffscreenCanvas(size, size);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(bitmap, 0, 0, size, size);
      return ctx.getImageData(0, 0, size, size);
    }

    const imageData16 = await raster(16);
    const imageData32 = await raster(32);
    const imageData48 = await raster(48);

    await chrome.action.setIcon({
      imageData: {
        16: imageData16,
        32: imageData32,
        48: imageData48
      }
    });
  } catch {
    // noop
  }
}

chrome.runtime.onInstalled.addListener(() => {
  setToolbarIconFromSvg();
});

chrome.runtime.onStartup.addListener(() => {
  setToolbarIconFromSvg();
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "GENERATE_PROPOSAL") return;

  (async () => {
    const settings = await getSettings();
    if (!settings.openaiApiKey) {
      sendResponse({
        ok: false,
        error:
          "Missing OpenAI API key. Open Settings and paste your key first."
      });
      return;
    }

    const job = msg?.payload?.job;
    if (!job?.title && !job?.description) {
      sendResponse({ ok: false, error: "Missing job title/description." });
      return;
    }

    const prompt = buildPrompt({ job, settings });
    const proposal = await callOpenAI({
      apiKey: settings.openaiApiKey,
      model: settings.model || "gpt-4.1-mini",
      temperature: Math.max(0, Math.min(2, Number(settings.temperature) || 0.7)),
      prompt
    });

    sendResponse({ ok: true, data: { proposal } });
  })().catch((e) => {
    sendResponse({ ok: false, error: String(e?.message || e) });
  });

  return true; // keep message channel open for async
});

