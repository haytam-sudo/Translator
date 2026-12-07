# Darija Translator – PHP web client

A browser client for the Translator API (`POST /api/translate`, see
`http://localhost:8080/Translator-1.0-SNAPSHOT/docs/`). It translates any language into Moroccan Darija.

It works like the Python client (`../translatorClientPython`), with its own "Majorelle" look (Majorelle blue,
saffron and a zellige pattern). The local server is written in
PHP and needs no framework or extra extension.

## Run
Requires PHP 8.0 or later.
```bash
php -S 127.0.0.1:3001 -t public router.php
```
Open http://localhost:3001 and sign in with the API's Basic auth credentials.

To use another API address, set `API_BASE`:
```bash
API_BASE=http://localhost:8080 php -S 127.0.0.1:3001 -t public router.php   # bootable JAR
```

| Env var    | Default                                         |
|------------|-------------------------------------------------|
| `API_BASE` | `http://localhost:8080/Translator-1.0-SNAPSHOT` |

## How it works
- `router.php` runs on PHP's built-in web server. Files in `public/` are served as they are.
- The backend sends no CORS headers, so `router.php` forwards `/api/*` to `API_BASE`, passing on the
  `Authorization` and `Content-Type` headers. It uses PHP's HTTP streams (`file_get_contents`), so the `curl`
  extension is not needed.
- It drops `WWW-Authenticate` from responses so the browser never shows its own login popup.
- If the API can't be reached it answers `502`, and `504` if it doesn't respond within 60 seconds.
- Only paths like `/api/translate` are forwarded: paths containing `..` are refused.
- The features (sign-in, translation, history, voice-to-voice, read aloud) are the same as the Python client's:
  see [`../translatorClientPython/README.md`](../translatorClientPython/README.md).

## Files
| File | Role |
|---|---|
| `router.php` | Static files and API proxy |
| `public/index.html`, `styles.css`, `app.js` | UI |
| `public/theme.css` | "Majorelle" theme (Majorelle blue, saffron, zellige pattern), light and dark |
| `public/fonts/`, `icons/` | Shared with the Python client and the Chrome extension |
