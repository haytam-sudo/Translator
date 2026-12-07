"use strict";

// The local PHP server (router.php) forwards /api/* to the Translator API.
const API = "/api/translate";
const AUTH_KEY = "translator_auth";
const HISTORY_KEY = "translator_history";
const HISTORY_MAX = 20;
const SPEECH_LANG_KEY = "translator_speech_lang";
const AUTO_SPEAK_KEY = "translator_auto_speak";
const DARIJA_LANG = "ar-MA";

const $ = (id) => document.getElementById(id);
const els = {
  loginView: $("login-view"), appView: $("app-view"), userBox: $("user-box"), userName: $("user-name"),
  loginForm: $("login-form"), username: $("username"), password: $("password"), remember: $("remember"),
  loginError: $("login-error"), loginBtn: $("login-btn"), logoutBtn: $("logout-btn"),
  form: $("translate-form"), source: $("source"), charCount: $("char-count"), clearBtn: $("clear-btn"),
  translateBtn: $("translate-btn"), output: $("output"), copyBtn: $("copy-btn"), translateError: $("translate-error"),
  historyList: $("history-list"), historyEmpty: $("history-empty"), historyClear: $("history-clear"), toast: $("toast"),
  speechLang: $("speech-lang"), micBtn: $("mic-btn"), speakSourceBtn: $("speak-source-btn"),
  speakOutputBtn: $("speak-output-btn"), autoSpeak: $("auto-speak")
};

const STATUS_MESSAGES = {
  400: "Invalid request: the text is missing or malformed.",
  401: "Your session is no longer valid. Please sign in again.",
  403: "Access denied: this user is not allowed to use the API.",
  500: "Server error: GEMINI_API_KEY is not configured on the server.",
  502: "Gemini returned an error.",
  503: "The request was interrupted.",
  504: "Gemini did not respond in time."
};

/* ---------- Auth ---------- */

function encodeBasic(username, password) {
  // UTF-8 safe base64.
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return btoa(String.fromCharCode(...bytes));
}

function loadAuth() {
  const raw = sessionStorage.getItem(AUTH_KEY) || localStorage.getItem(AUTH_KEY);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

function saveAuth(auth, remember) {
  const raw = JSON.stringify(auth);
  sessionStorage.setItem(AUTH_KEY, raw);
  if (remember) localStorage.setItem(AUTH_KEY, raw);
}

function clearAuth() {
  sessionStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_KEY);
}

let auth = loadAuth();

/* ---------- API ---------- */

async function apiFetch(url, options = {}, token = auth?.token) {
  return fetch(url, {
    ...options,
    headers: { Accept: "application/json", Authorization: `Basic ${token}`, ...options.headers }
  });
}

/** GET without text: 400 means the credentials are valid (no Gemini call), 401 means they are not. */
async function checkCredentials(token) {
  const res = await apiFetch(API, {}, token);
  if (res.status === 401 || res.status === 403) return false;
  if (res.status === 400) return true;
  const body = await res.json().catch(() => null);
  throw new Error(body?.error || STATUS_MESSAGES[res.status] || `HTTP ${res.status}`);
}

async function translate(text) {
  const res = await apiFetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text })
  });
  const body = await res.json().catch(() => null);
  if (res.status === 401) {
    logout(STATUS_MESSAGES[401]);
    throw new Error(STATUS_MESSAGES[401]);
  }
  if (!res.ok) throw new Error(body?.error || STATUS_MESSAGES[res.status] || `HTTP ${res.status}`);
  if (!body || typeof body.translation !== "string") throw new Error("Unexpected response from the API.");
  return body;
}

/* ---------- Views ---------- */

function showLogin(message) {
  els.appView.hidden = true;
  els.userBox.hidden = true;
  els.loginView.hidden = false;
  els.loginError.textContent = message || "";
  els.loginError.hidden = !message;
  els.password.value = "";
  (els.username.value ? els.password : els.username).focus();
}

function showApp() {
  els.loginView.hidden = true;
  els.appView.hidden = false;
  els.userBox.hidden = false;
  els.userName.textContent = auth.username;
  renderHistory();
  els.source.focus();
}

function logout(message) {
  stopListening(true);
  stopSpeaking();
  clearAuth();
  auth = null;
  showLogin(message);
}

els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = els.username.value.trim();
  const token = encodeBasic(username, els.password.value);
  els.loginBtn.disabled = true;
  els.loginError.hidden = true;
  try {
    if (!(await checkCredentials(token))) {
      showLogin("Wrong username or password.");
      return;
    }
    auth = { username, token };
    saveAuth(auth, els.remember.checked);
    showApp();
  } catch (err) {
    showLogin(err instanceof TypeError ? "Can't reach the server. Is the PHP server running?" : err.message);
  } finally {
    els.loginBtn.disabled = false;
  }
});

els.logoutBtn.addEventListener("click", () => logout());

/* ---------- Translate ---------- */

function setOutput(text) {
  els.output.textContent = "";
  if (text) {
    els.output.textContent = text;
  } else {
    const span = document.createElement("span");
    span.className = "placeholder";
    span.dir = "ltr";
    span.textContent = "The translation will appear here.";
    els.output.append(span);
  }
  els.copyBtn.disabled = !text;
  els.speakOutputBtn.disabled = !text;
}

function setLoading(loading) {
  els.translateBtn.disabled = loading;
  els.output.classList.toggle("loading", loading);
  els.translateBtn.querySelector(".btn-label").textContent = loading ? "Translating…" : "Translate";
}

/** Translates the source text; with speakResult, reads the Darija result aloud (voice-to-voice). */
async function runTranslate({ speakResult = false } = {}) {
  const text = els.source.value.trim();
  if (!text) {
    els.source.focus();
    return;
  }
  stopSpeaking();
  els.translateError.hidden = true;
  setLoading(true);
  try {
    const result = await translate(text);
    setOutput(result.translation);
    addHistory(result);
    if (speakResult) speak(result.translation, DARIJA_LANG, els.speakOutputBtn);
  } catch (err) {
    els.translateError.textContent = err instanceof TypeError ? "Can't reach the server. Is the PHP server running?" : err.message;
    els.translateError.hidden = false;
  } finally {
    setLoading(false);
  }
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  runTranslate();
});

els.source.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) els.form.requestSubmit();
});
els.source.addEventListener("input", updateCount);
function updateCount() {
  els.charCount.textContent = `${els.source.value.length} / ${els.source.maxLength}`;
}

els.clearBtn.addEventListener("click", () => {
  stopListening(true);
  stopSpeaking();
  els.source.value = "";
  updateCount();
  setOutput("");
  els.translateError.hidden = true;
  els.source.focus();
});

els.copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.output.textContent);
    toast("Copied");
  } catch {
    toast("Copy failed");
  }
});

let toastTimer;
function toast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (els.toast.hidden = true), 1600);
}

/* ---------- History ---------- */

function getHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}

function addHistory({ text, translation }) {
  const items = getHistory().filter((h) => h.text !== text);
  items.unshift({ text, translation });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, HISTORY_MAX)));
  renderHistory();
}

function renderHistory() {
  const items = getHistory();
  els.historyList.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      const src = Object.assign(document.createElement("span"), { className: "src", textContent: item.text });
      const dst = Object.assign(document.createElement("span"), { className: "dst", textContent: item.translation });
      btn.append(src, dst);
      btn.addEventListener("click", () => {
        stopSpeaking();
        els.source.value = item.text;
        updateCount();
        setOutput(item.translation);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      li.append(btn);
      return li;
    })
  );
  els.historyEmpty.hidden = items.length > 0;
  els.historyClear.hidden = items.length === 0;
}

els.historyClear.addEventListener("click", () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

/* ---------- Speech: read aloud (text-to-speech) ---------- */

// Languages offered for speaking into the microphone and reading the source aloud.
const SPEECH_LANGS = [
  ["en-US", "English (US)"], ["en-GB", "English (UK)"], ["fr-FR", "French"], ["es-ES", "Spanish"],
  ["de-DE", "German"], ["it-IT", "Italian"], ["pt-PT", "Portuguese"], ["pt-BR", "Portuguese (BR)"],
  ["nl-NL", "Dutch"], ["ar-SA", "Arabic (MSA)"], ["ar-MA", "Arabic (Morocco)"], ["tr-TR", "Turkish"],
  ["ru-RU", "Russian"], ["zh-CN", "Chinese"], ["ja-JP", "Japanese"], ["ko-KR", "Korean"], ["hi-IN", "Hindi"]
];

const synth = window.speechSynthesis;
let speakRun = 0;
let speakingBtn = null;

const normLang = (lang) => lang.replace("_", "-").toLowerCase();

/** Best installed voice for a BCP-47 tag: exact match, then same base language. */
function pickVoice(lang) {
  const voices = synth.getVoices();
  const want = normLang(lang);
  const base = want.split("-")[0];
  return (
    voices.find((v) => normLang(v.lang) === want) ||
    voices.find((v) => normLang(v.lang).split("-")[0] === base) ||
    null
  );
}

/** Splits text into sentence-sized pieces: Chrome stops reading long utterances after ~15 s. */
function chunkText(text, max = 180) {
  const chunks = [];
  for (const sentence of text.split(/(?<=[.!?؟؛。])\s+|\n+/)) {
    let cur = "";
    for (const word of sentence.split(/\s+/).filter(Boolean)) {
      if (cur && cur.length + word.length + 1 > max) {
        chunks.push(cur);
        cur = word;
      } else {
        cur = cur ? `${cur} ${word}` : word;
      }
    }
    if (cur) chunks.push(cur);
  }
  return chunks;
}

function setSpeakingBtn(btn) {
  if (speakingBtn) {
    speakingBtn.classList.remove("active");
    speakingBtn.title = "Read aloud";
  }
  speakingBtn = btn;
  if (btn) {
    btn.classList.add("active");
    btn.title = "Stop reading";
  }
}

function stopSpeaking() {
  if (!synth) return;
  speakRun++;
  synth.cancel();
  setSpeakingBtn(null);
}

function speak(text, lang, btn) {
  if (!synth) {
    toast("Read aloud isn't supported in this browser");
    return;
  }
  stopSpeaking();
  const chunks = chunkText(text);
  if (!chunks.length) return;

  const voice = pickVoice(lang);
  if (!voice && synth.getVoices().length) {
    const name = lang === DARIJA_LANG ? "Arabic" : langLabel(lang);
    toast(`No ${name} voice is installed; reading may not work`);
  }

  const run = speakRun;
  const done = () => { if (run === speakRun) setSpeakingBtn(null); };
  setSpeakingBtn(btn);
  chunks.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = voice?.lang || lang;
    if (voice) u.voice = voice;
    if (i === chunks.length - 1) u.onend = done;
    u.onerror = (e) => {
      if (e.error !== "interrupted" && e.error !== "canceled" && run === speakRun) toast("Couldn't read the text aloud");
      done();
    };
    synth.speak(u);
  });
}

function toggleSpeak(btn, getText, lang) {
  if (speakingBtn === btn) {
    stopSpeaking();
    return;
  }
  const text = getText().trim();
  if (!text) {
    toast("Nothing to read");
    return;
  }
  speak(text, lang, btn);
}

els.speakSourceBtn.addEventListener("click", () =>
  toggleSpeak(els.speakSourceBtn, () => els.source.value, els.speechLang.value)
);
els.speakOutputBtn.addEventListener("click", () =>
  toggleSpeak(els.speakOutputBtn, () => els.output.textContent, DARIJA_LANG)
);

if (synth) {
  synth.getVoices(); // Chrome loads voices lazily.
  synth.addEventListener?.("voiceschanged", () => synth.getVoices());
} else {
  for (const b of [els.speakSourceBtn, els.speakOutputBtn]) b.title = "Read aloud isn't supported in this browser";
  els.speakSourceBtn.disabled = true;
}

/* ---------- Speech: voice-to-voice translation (speech-to-text) ---------- */

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

const SPEECH_ERRORS = {
  "not-allowed": "Microphone access was blocked. Allow it in the browser's site settings.",
  "service-not-allowed": "Speech recognition isn't allowed in this browser.",
  "audio-capture": "No microphone was found.",
  "no-speech": "No speech detected. Try again.",
  network: "Speech recognition needs an internet connection.",
  "language-not-supported": "This language isn't supported for voice input."
};

function langLabel(code) {
  return SPEECH_LANGS.find(([c]) => c === code)?.[1] || code;
}

function initSpeechLang() {
  els.speechLang.replaceChildren(
    ...SPEECH_LANGS.map(([code, name]) => new Option(name, code))
  );
  const saved = localStorage.getItem(SPEECH_LANG_KEY);
  const nav = navigator.language || "en-US";
  const codes = SPEECH_LANGS.map(([c]) => c);
  els.speechLang.value =
    (codes.includes(saved) && saved) ||
    codes.find((c) => normLang(c) === normLang(nav)) ||
    codes.find((c) => normLang(c).split("-")[0] === normLang(nav).split("-")[0]) ||
    "en-US";
  els.speechLang.addEventListener("change", () => localStorage.setItem(SPEECH_LANG_KEY, els.speechLang.value));

  els.autoSpeak.checked = localStorage.getItem(AUTO_SPEAK_KEY) !== "0";
  els.autoSpeak.addEventListener("change", () => localStorage.setItem(AUTO_SPEAK_KEY, els.autoSpeak.checked ? "1" : "0"));
}

function setListening(listening) {
  els.micBtn.classList.toggle("active", listening);
  els.micBtn.title = listening ? "Stop listening" : "Speak to translate";
  els.source.placeholder = listening
    ? `Listening (${langLabel(els.speechLang.value)})…`
    : "Type or paste text to translate…";
  els.speechLang.disabled = listening;
}

/** Stops the microphone. With discard, whatever was heard is not translated. */
function stopListening(discard = false) {
  if (!recognition) return;
  if (discard) recognition.abort();
  else recognition.stop();
}

function startListening() {
  stopSpeaking();
  const rec = new Recognition();
  rec.lang = els.speechLang.value;
  rec.interimResults = true;
  rec.continuous = false; // Ends after a pause, then the text is translated and spoken.
  rec.maxAlternatives = 1;

  let heard = "";
  let error = null;
  rec.onresult = (e) => {
    let finalText = "";
    let interim = "";
    for (const result of e.results) {
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }
    heard = finalText.trim();
    els.source.value = `${finalText}${interim}`.trim();
    updateCount();
  };
  rec.onerror = (e) => { error = e.error; };
  rec.onend = () => {
    if (recognition === rec) recognition = null;
    setListening(false);
    if (error === "aborted") return;
    if (heard) {
      els.source.value = heard;
      updateCount();
      runTranslate({ speakResult: els.autoSpeak.checked });
    } else if (error || !els.source.value.trim()) {
      els.translateError.textContent = SPEECH_ERRORS[error] || (error ? `Voice input failed (${error}).` : SPEECH_ERRORS["no-speech"]);
      els.translateError.hidden = false;
    }
  };

  els.source.value = "";
  updateCount();
  setOutput("");
  els.translateError.hidden = true;
  recognition = rec;
  setListening(true);
  try {
    rec.start();
  } catch {
    recognition = null;
    setListening(false);
  }
}

els.micBtn.addEventListener("click", () => (recognition ? stopListening() : startListening()));

initSpeechLang();
if (!Recognition) {
  els.micBtn.disabled = true;
  els.micBtn.title = "Voice input isn't supported in this browser. Try Chrome or Edge.";
}

/* ---------- Start ---------- */

if (auth?.token) showApp();
else showLogin();
