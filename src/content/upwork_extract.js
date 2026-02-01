function firstText(selectors) {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    const txt = extractText(el);
    if (txt) return txt;
  }
  return "";
}

function extractText(el) {
  if (!el) return "";
  const raw = (el.innerText || el.textContent || "").trim();
  // Normalize whitespace a bit while preserving newlines.
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function guessJobTitle() {
  // Upwork pages change frequently; keep multiple fallbacks.
  return (
    firstText([
      'h1[data-test="job-title"]',
      '[data-test="job-title"] h1',
      "header h1",
      "h1"
    ]) || document.title.replace(/\s*\|\s*Upwork\s*$/i, "").trim()
  );
}

function guessJobDescription() {
  // Common current Upwork DOM (your example):
  // <div data-test="Description"><p class="... multiline-text">...</p></div>
  const containers = Array.from(
    document.querySelectorAll(
      '[data-test="Description"], [data-test="description"], [data-test="JOB_DESCRIPTION"]'
    )
  );

  // Prefer explicit multiline text nodes within the container(s)
  for (const c of containers) {
    const explicit = extractText(c.querySelector("p.multiline-text"));
    if (explicit) return explicit.length > 8000 ? explicit.slice(0, 8000) : explicit;
  }

  // Otherwise join paragraphs/lists inside the container(s)
  for (const c of containers) {
    const parts = Array.from(c.querySelectorAll("p, li"))
      .map((n) => extractText(n))
      .filter(Boolean);
    const txt = parts.length ? parts.join("\n\n") : extractText(c);
    if (txt) return txt.length > 8000 ? txt.slice(0, 8000) : txt;
  }

  // Fallback: find a "Summary" label and take the nearest paragraph
  const summaryLabel = Array.from(document.querySelectorAll("strong, h3, h2"))
    .find((el) => extractText(el).toLowerCase() === "summary");
  if (summaryLabel) {
    const root = summaryLabel.closest('[data-test], section, div') || summaryLabel.parentElement;
    const p = root?.querySelector?.("p.multiline-text, p");
    const txt = extractText(p);
    if (txt) return txt.length > 8000 ? txt.slice(0, 8000) : txt;
  }

  const candidates = [
    '[data-test="job-description-text"]',
    '[data-test="job-description"]',
    '[data-qa="job-description"]',
    'section[data-test="job-description"]',
    '[data-test="Description"] p.multiline-text',
    'p.multiline-text',
    '.multiline-text',
    "article",
    'main [role="main"]'
  ];

  // Prefer the largest block of meaningful text.
  let best = "";
  for (const sel of candidates) {
    const els = Array.from(document.querySelectorAll(sel));
    for (const el of els) {
      const txt = extractText(el);
      if (txt.length > best.length) best = txt;
    }
  }

  // If we got a huge page text, try to trim to a reasonable window.
  if (best.length > 8000) best = best.slice(0, 8000);
  return best;
}

function isLikelyUpworkJobPage(url) {
  try {
    const u = new URL(url);
    if (u.hostname !== "www.upwork.com") return false;
    // Common patterns: /jobs/, /freelance-jobs/, /freelance-jobs/apply/
    return (
      u.pathname.includes("/jobs/") ||
      u.pathname.includes("/freelance-jobs/") ||
      u.pathname.includes("/ab/") ||
      u.pathname.includes("/nx/jobs/")
    );
  } catch {
    return false;
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "UPWORK_EXTRACT") return;

  try {
    const url = location.href;
    if (!isLikelyUpworkJobPage(url)) {
      sendResponse({
        ok: false,
        error: "This doesn’t look like an Upwork job page. Open a job post first."
      });
      return;
    }

    const title = guessJobTitle();
    const description = guessJobDescription();

    if (!title && !description) {
      sendResponse({
        ok: false,
        error:
          "Could not find the job title/description (Upwork DOM may have changed)."
      });
      return;
    }

    sendResponse({
      ok: true,
      data: {
        title,
        description,
        url
      }
    });
  } catch (e) {
    sendResponse({ ok: false, error: String(e?.message || e) });
  }
});

