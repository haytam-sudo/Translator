# Darija Translator – web client

A browser client for the Translator API (`POST /api/translate`, see
`http://localhost:8080/Translator-1.0-SNAPSHOT/docs/`). It translates any language into Moroccan Darija.

## Run
```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```
Open http://localhost:3000 and sign in with the API's Basic auth credentials.

| Env var    | Default                                       |
|------------|-----------------------------------------------|
| `PORT`     | `3000`                                        |
| `API_BASE` | `http://localhost:8080/Translator-1.0-SNAPSHOT` |

## How it works
- The backend sends no CORS headers, so the Flask app (`app.py`) serves `public/` and forwards `/api/*` to `API_BASE`.
  It drops `WWW-Authenticate` from responses so the browser never shows its own login popup.
- Sign-in checks the credentials with `GET /api/translate` without `text`: 400 means they are valid, 401 means
  they are not. This doesn't call Gemini.
- Credentials are kept in `sessionStorage`, or in `localStorage` if you tick *Remember me*.
- Recent translations (last 20) are kept in `localStorage`.
- Ctrl+Enter translates. The copy button copies the Darija result.
- **Voice-to-voice translation**: pick the language you speak in the source pane, press the microphone and speak.
  When you pause, the text is translated and the Darija result is read aloud (untick *Read the translation aloud
  after voice input* to only translate). Press the microphone again to stop early. This uses the browser's
  Web Speech API (`SpeechRecognition`), which Chrome and Edge support and Firefox does not. Chrome sends the audio
  to Google's speech service, so it needs an internet connection.
- **Read aloud**: the speaker buttons read the source (in the chosen speech language) or the Darija result
  (with an `ar-MA` voice, or any Arabic voice) using `speechSynthesis`. Press again to stop. There is no Darija
  voice as such; the Arabic voices installed in the browser or OS are used. On Linux, Chromium needs
  speech-dispatcher with an Arabic voice (e.g. espeak-ng); Chrome and Edge also offer online voices.

## Files
| File | Role |
|---|---|
| `app.py` | Flask app: static files and API proxy |
| `requirements.txt` | Flask, requests |
| `public/index.html`, `styles.css`, `app.js` | UI |
| `public/theme.css`, `fonts/`, `icons/` | Shared with the PHP client (`../translatorClientPhP`) and the Chrome extension (`../translatorExtention`) |
