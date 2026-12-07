// Shared client for the Translator API (see openapi.yaml served by the backend).
export const DEFAULT_BASE_URL = "http://localhost:8080/Translator-1.0-SNAPSHOT";
export const DEFAULT_USERNAME = "admin";
export const DEFAULT_PASSWORD = ""; // set it in the extension settings (⚙), never in the code
const TIMEOUT_MS = 60000;

export async function getBaseUrl() {
  const { baseUrl } = await chrome.storage.sync.get("baseUrl");
  return (baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

/** Basic auth credentials, kept in local (not synced) storage. */
export async function getCredentials() {
  const { username, password } = await chrome.storage.local.get(["username", "password"]);
  return {
    username: username ?? DEFAULT_USERNAME,
    password: password ?? DEFAULT_PASSWORD
  };
}

function basicAuthHeader({ username, password }) {
  // A header with an empty username or password makes WildFly's Basic auth crash (500), so never send one.
  if (!username || !password) return {};
  // UTF-8 safe base64 (btoa alone fails on non-Latin1 characters).
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return { Authorization: `Basic ${btoa(String.fromCharCode(...bytes))}` };
}

const STATUS_MESSAGES = {
  400: "Invalid request: the text is missing or malformed.",
  401: "Authentication failed: check the username and password in Settings.",
  403: "Access denied: this user is not allowed to use the API.",
  500: "Server error: check the WildFly server log.",
  502: "Gemini returned an error.",
  503: "The request was interrupted.",
  504: "Gemini did not respond in time."
};

/** POST /api/translate → { text, targetLanguage, translation } */
export async function translate(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) throw new Error("Nothing to translate.");

  const credentials = await getCredentials();
  if (!credentials.username || !credentials.password) {
    throw new Error("Enter the API username and password in Settings (⚙).");
  }

  const url = `${await getBaseUrl()}/api/translate`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...basicAuthHeader(credentials)
      },
      body: JSON.stringify({ text: trimmed }),
      signal: controller.signal
    });
  } catch (e) {
    if (e.name === "AbortError") throw new Error("The request timed out.");
    throw new Error(`Can't reach the API at ${url}. Is the server running?`);
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON body */
  }

  if (!res.ok) {
    throw new Error(body?.error || STATUS_MESSAGES[res.status] || `HTTP ${res.status}`);
  }
  if (!body || typeof body.translation !== "string") {
    throw new Error("Unexpected response from the API.");
  }
  return body;
}
