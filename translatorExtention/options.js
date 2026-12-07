import {
  DEFAULT_BASE_URL,
  DEFAULT_USERNAME,
  DEFAULT_PASSWORD,
  getBaseUrl,
  getCredentials,
  translate
} from "./api.js";

const field = document.getElementById("baseUrl");
const userField = document.getElementById("username");
const passField = document.getElementById("password");
const status = document.getElementById("status");

function show(msg, ok) {
  status.textContent = msg;
  status.className = ok ? "ok" : "err";
}

async function save(url, username = userField.value, password = passField.value) {
  url = url.trim().replace(/\/+$/, "");
  try {
    new URL(url);
  } catch {
    return show("Enter a valid URL.", false);
  }

  await chrome.storage.sync.set({ baseUrl: url });
  await chrome.storage.local.set({ username: username.trim(), password });
  field.value = url;
  userField.value = username.trim();
  passField.value = password;
  show("Saved.", true);
}

document.getElementById("save").addEventListener("click", () => save(field.value));
document.getElementById("reset").addEventListener("click", () => save(DEFAULT_BASE_URL, DEFAULT_USERNAME, DEFAULT_PASSWORD));
document.getElementById("test").addEventListener("click", async () => {
  show("Testing…", true);
  try {
    const r = await translate("Hello");
    status.className = "ok";
    status.replaceChildren(
      "✓ Connected — \"Hello\" → ",
      Object.assign(document.createElement("span"), { className: "ar", textContent: r.translation, dir: "rtl" })
    );
  } catch (e) {
    show(e.message, false);
  }
});

document.getElementById("shortcuts").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
});

getBaseUrl().then((u) => (field.value = u));
getCredentials().then(({ username, password }) => {
  userField.value = username;
  passField.value = password;
});

document.getElementById("showPass").addEventListener("change", (e) => {
  passField.type = e.target.checked ? "text" : "password";
});
