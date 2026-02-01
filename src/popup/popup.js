import { proposalToDocxBlob } from "../lib/docx.js";

const $ = (id) => document.getElementById(id);

const els = {
  openOptions: $("openOptions"),
  extract: $("extract"),
  generate: $("generate"),
  jobMeta: $("jobMeta"),
  proposal: $("proposal"),
  copy: $("copy"),
  downloadDocx: $("downloadDocx"),
  clear: $("clear"),
  status: $("status")
};

function setStatus(msg, kind = "info") {
  els.status.textContent = msg || "";
  els.status.style.color =
    kind === "error" ? "rgba(239,68,68,0.95)" : "rgba(169,184,214,0.95)";
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function extractJobFromTab() {
  const tab = await getActiveTab();
  if (!tab?.id) throw new Error("No active tab found.");

  const res = await chrome.tabs.sendMessage(tab.id, { type: "UPWORK_EXTRACT" });
  if (!res?.ok) throw new Error(res?.error || "Failed to extract job info.");
  return res.data;
}

function renderJobMeta(job) {
  const title = job?.title?.trim() || "(no title)";
  const url = job?.url || "(no url)";
  const desc = (job?.description || "").trim();
  const descPreview =
    desc.length > 350 ? `${desc.slice(0, 350)}…` : desc || "(no description)";
  els.jobMeta.textContent = `Title: ${title}\nURL: ${url}\n\nDescription preview:\n${descPreview}`;
}

async function generateProposal(job) {
  const res = await chrome.runtime.sendMessage({
    type: "GENERATE_PROPOSAL",
    payload: { job }
  });
  if (!res?.ok) throw new Error(res?.error || "Generation failed.");
  return res.data;
}

els.openOptions.addEventListener("click", async () => {
  await chrome.runtime.openOptionsPage();
});

els.extract.addEventListener("click", async () => {
  try {
    setStatus("Extracting job from current tab…");
    const job = await extractJobFromTab();
    window.__lastJob = job;
    renderJobMeta(job);
    setStatus("Job extracted.");
  } catch (e) {
    setStatus(String(e?.message || e), "error");
  }
});

els.generate.addEventListener("click", async () => {
  try {
    setStatus("Extracting job…");
    const job = window.__lastJob || (await extractJobFromTab());
    window.__lastJob = job;
    renderJobMeta(job);

    setStatus("Generating proposal with GPT…");
    const { proposal } = await generateProposal(job);
    els.proposal.value = proposal || "";
    setStatus("Proposal generated.");
  } catch (e) {
    setStatus(String(e?.message || e), "error");
  }
});

els.copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.proposal.value || "");
    setStatus("Copied to clipboard.");
  } catch (e) {
    setStatus("Copy failed (try selecting and copying manually).", "error");
  }
});

function sanitizeFilename(s) {
  return String(s || "")
    .trim()
    .replace(/[\s]+/g, " ")
    .replace(/[\/\\?%*:|"<>]/g, "-")
    .slice(0, 120)
    .trim();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

els.downloadDocx.addEventListener("click", async () => {
  try {
    const proposalText = (els.proposal.value || "").trim();
    if (!proposalText) {
      setStatus("Nothing to download (proposal is empty).", "error");
      return;
    }

    const title = sanitizeFilename(window.__lastJob?.title) || "proposal";
    const filename = `${title}.docx`;
    const blob = proposalToDocxBlob({ proposalText });
    downloadBlob(blob, filename);
    setStatus("Downloaded .docx.");
  } catch (e) {
    setStatus(String(e?.message || e), "error");
  }
});

els.clear.addEventListener("click", () => {
  els.proposal.value = "";
  setStatus("");
});

