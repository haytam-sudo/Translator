import { translate } from "./api.js";

const $ = (id) => document.getElementById(id);
const input = $("input");
const btn = $("translate");
const btnLabel = btn.querySelector(".btn-label");
const follow = $("follow");
const HISTORY_MAX = 10;

let requestId = 0;

/* ---------- UI state ---------- */

function updateCount() {
  $("count").textContent = input.value.length.toLocaleString();
}

function updateEmpty() {
  $("empty").hidden =
    !!input.value || !$("output").hidden || !$("error").hidden || !$("history-section").hidden;
}

function setLoading(on) {
  btn.disabled = on;
  btnLabel.replaceChildren(
    ...(on
      ? [Object.assign(document.createElement("span"), { className: "spinner" }), "Translating…"]
      : ["Translate"])
  );
}

function showResult(text) {
  $("skeleton").hidden = true;
  $("result").textContent = text;
  $("output").hidden = false;
  $("error").hidden = true;
  updateEmpty();
}

function showSkeleton() {
  $("result").textContent = "";
  $("skeleton").hidden = false;
  $("output").hidden = false;
  $("error").hidden = true;
  updateEmpty();
}

function showError(message) {
  $("output").hidden = true;
  $("error-text").textContent = message;
  $("error").hidden = false;
  updateEmpty();
}

let toastTimer;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1400);
}

/* ---------- translate ---------- */

async function run() {
  const text = input.value;
  if (!text.trim()) return input.focus();

  const id = ++requestId;
  setLoading(true);
  showSkeleton();
  try {
    const { translation } = await translate(text);
    if (id !== requestId) return; // superseded by a newer request
    showResult(translation);
    addHistory(text.trim(), translation);
  } catch (e) {
    if (id === requestId) showError(e.message);
  } finally {
    if (id === requestId) setLoading(false);
  }
}

function setText(text, autoTranslate) {
  input.value = text.trim();
  updateCount();
  updateEmpty();
  if (autoTranslate) run();
}

/* ---------- events ---------- */

btn.addEventListener("click", run);
input.addEventListener("input", () => {
  updateCount();
  updateEmpty();
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    run();
  }
});
$("clear").addEventListener("click", () => {
  requestId++;
  setLoading(false);
  input.value = "";
  $("output").hidden = true;
  $("error").hidden = true;
  updateCount();
  updateEmpty();
  input.focus();
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("result").textContent);
    toast("Copied to clipboard");
  } catch {
    toast("Couldn't copy");
  }
});
$("options").addEventListener("click", () => chrome.runtime.openOptionsPage());

/* ---------- text coming from the page ---------- */

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "darija:selection" && follow.checked) setText(msg.text, true);
});

async function consumePending() {
  const { pending } = await chrome.storage.session.get("pending");
  if (!pending) return;
  await chrome.storage.session.remove("pending");
  setText(pending.text, pending.autoTranslate);
}
chrome.storage.session.onChanged.addListener((changes) => {
  if (changes.pending?.newValue) consumePending();
});

chrome.storage.sync.get("followSelection").then(({ followSelection }) => {
  if (followSelection === false) follow.checked = false;
});
follow.addEventListener("change", () =>
  chrome.storage.sync.set({ followSelection: follow.checked })
);

/* ---------- history ---------- */

async function addHistory(text, translation) {
  const { history = [] } = await chrome.storage.local.get("history");
  const next = [{ text, translation }, ...history.filter((h) => h.text !== text)].slice(0, HISTORY_MAX);
  await chrome.storage.local.set({ history: next });
  renderHistory(next);
}

function renderHistory(history) {
  $("history").replaceChildren(
    ...history.map((h) => {
      const li = document.createElement("li");
      li.title = h.text;
      const src = Object.assign(document.createElement("div"), { className: "h-src", textContent: h.text });
      const dst = Object.assign(document.createElement("div"), { className: "h-dst", textContent: h.translation, dir: "rtl" });
      li.append(src, dst);
      li.addEventListener("click", () => {
        requestId++;
        setLoading(false);
        input.value = h.text;
        updateCount();
        showResult(h.translation);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      return li;
    })
  );
  $("history-section").hidden = history.length === 0;
  updateEmpty();
}

$("clear-history").addEventListener("click", async () => {
  await chrome.storage.local.remove("history");
  renderHistory([]);
});

/* ---------- startup ---------- */

chrome.storage.local.get("history").then(({ history = [] }) => renderHistory(history));

/** Make sure the tab is watching selections (covers tabs opened before the extension loaded). */
function ensureWatcher(tabId) {
  return chrome.scripting
    .executeScript({ target: { tabId, allFrames: true }, files: ["content.js"] })
    .catch(() => {}); // restricted page (chrome://, Web Store…)
}

chrome.tabs.onActivated.addListener(({ tabId }) => ensureWatcher(tabId));

(async () => {
  await consumePending();
  let tab;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch {
    return;
  }
  if (!tab) return;
  ensureWatcher(tab.id);
  if (input.value) return;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => window.getSelection().toString()
    });
    const text = results.map((r) => r.result).find((t) => t && t.trim());
    if (text && !input.value && follow.checked) setText(text, true);
  } catch {
    /* restricted page */
  }
})();
