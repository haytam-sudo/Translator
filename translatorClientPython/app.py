"""Translator web client (Flask): serves ./public and forwards /api/* to the Translator API.

The backend sends no CORS headers, so the browser talks only to this app.
"""

import os

import requests
from flask import Flask, Response, jsonify, request

PORT = int(os.environ.get("PORT", "3000"))
API_BASE = os.environ.get("API_BASE", "http://localhost:8080/Translator-1.0-SNAPSHOT").rstrip("/")
TIMEOUT_S = 60

# Files in ./public are served from the site root: /app.js, /theme.css, /fonts/…
app = Flask(__name__, static_folder="public", static_url_path="")


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.route("/api/<path:subpath>", methods=["GET", "POST"])
def proxy(subpath):
    headers = {"Accept": "application/json"}
    for name in ("Content-Type", "Authorization"):
        if name in request.headers:
            headers[name] = request.headers[name]

    try:
        upstream = requests.request(
            request.method,
            f"{API_BASE}/api/{subpath}",
            params=request.args,
            data=request.get_data() or None,
            headers=headers,
            timeout=TIMEOUT_S,
        )
    except requests.Timeout:
        return jsonify(error="The Translator API did not respond in time."), 504
    except requests.ConnectionError:
        return jsonify(error=f"Can't reach the Translator API at {API_BASE}. Is it running?"), 502

    # WWW-Authenticate is not forwarded, so the browser never shows its own login popup.
    return Response(
        upstream.content,
        status=upstream.status_code,
        content_type=upstream.headers.get("Content-Type", "application/octet-stream"),
    )


if __name__ == "__main__":
    print(f"Forwarding /api/* to {API_BASE}/api/*")
    app.run(host="127.0.0.1", port=PORT, debug=os.environ.get("FLASK_DEBUG") == "1")
