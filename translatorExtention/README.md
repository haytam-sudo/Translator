# Darija Translator – Chrome extension

A Chrome extension (Manifest V3) that works in a **side panel** (`chrome.sidePanel` API). It uses the Translator API at
`http://localhost:8080/Translator-1.0-SNAPSHOT` to translate text from any language into Moroccan Darija.

## Usage
- **Open the panel**: click the extension's toolbar icon.
- **Type text** in the panel and click **Translate** (or press Ctrl+Enter).
- **Select text on any page**: while the panel is open, the selection is pasted into the text box and translated right away. To stop this, turn off *Auto-translate selection*.
- **Right-click → Translate "…" to Darija**: opens the panel and translates the selection right away.
- **Alt+Shift+T**: does the same for the current selection. You can change the shortcut at `chrome://extensions/shortcuts`.
- **Recent**: the panel lists your last 10 translations. Click one to show it again.
- **Settings** (⚙): change the API base URL, the Basic auth username and password, and test the connection.

## Install
1. Start the backend so that `http://localhost:8080/Translator-1.0-SNAPSHOT/api/translate` responds.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select this folder. You need Chrome 116 or later.

## Files
| File | Role |
|---|---|
| `manifest.json` | MV3 manifest, side panel, permissions |
| `background.js` | Opens the panel from the icon, context menu and shortcut |
| `content.js` | Sends the page selection to the panel |
| `sidepanel.html/css/js` | Panel UI |
| `theme.css` | Shared design tokens: colors, light/dark mode, buttons |
| `icons/logo.svg` | Logo source. `logo-small.svg` is the simplified 16px version |
| `fonts/` | Noto Sans Arabic (SIL Open Font License) for the Darija text |
| `api.js` | Client for `POST /api/translate` |
| `options.html/js` | API URL and Basic auth settings |

## Design
- Light and dark themes follow your system setting.
- The logo shows two speech bubbles, one for the source text and one for the Darija result, with a zellige 8-point star.
- To regenerate the PNG icons, render `icons/logo.svg` at 1024px and downscale it to 128, 48 and 32. The 16px icon comes from `logo-small.svg`.

## Notes
- The API is protected by HTTP Basic auth. Every request sends an `Authorization: Basic …` header. The credentials are stored in `chrome.storage.local`, so they are not synced to your other devices. The default username (`admin`) and URL are set in `api.js`; the password is empty, so enter it once in **Settings** (⚙). Never put a real password in the code.
- All API calls come from the panel, so the server does not need CORS headers.
- The extension needs `<all_urls>` host access to read selections on any page. It also lets the API URL point to any host.
- Tabs that were already open when the extension was installed or reloaded are picked up automatically; no refresh needed. Restricted pages (chrome://, the Web Store) can't be read.
