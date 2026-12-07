<?php
/**
 * Translator web client (PHP): serves ./public and forwards /api/* to the Translator API.
 *
 * Run with PHP's built-in server:
 *   php -S 127.0.0.1:3001 -t public router.php
 *
 * The backend sends no CORS headers, so the browser talks only to this server.
 */

declare(strict_types=1);

const TIMEOUT_S = 60;

$apiBase = rtrim(getenv('API_BASE') ?: 'http://localhost:8080/Translator-1.0-SNAPSHOT', '/');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

if (str_starts_with($path, '/api/')) {
    proxy($apiBase, $path);
    return true;
}

// Anything else is a static file from ./public (index.html for "/"), served by the built-in server.
return false;


function proxy(string $apiBase, string $path): void
{
    $method = $_SERVER['REQUEST_METHOD'];
    if ($method !== 'GET' && $method !== 'POST') {
        jsonError(405, 'Method not allowed.');
        return;
    }
    // Only plain API paths: no "..", so the proxy can't reach other apps on the backend server.
    if (!preg_match('#^/api/[A-Za-z0-9_/-]+$#', $path)) {
        jsonError(404, 'Not found.');
        return;
    }

    $query = $_SERVER['QUERY_STRING'] ?? '';
    $url = $apiBase . $path . ($query !== '' ? '?' . $query : '');

    // Forward only the headers the API needs.
    $headers = ['Accept: application/json'];
    foreach (getallheaders() as $name => $value) {
        if (strcasecmp($name, 'Content-Type') === 0 || strcasecmp($name, 'Authorization') === 0) {
            $headers[] = "$name: $value";
        }
    }

    $context = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headers),
            'content' => $method === 'POST' ? file_get_contents('php://input') : '',
            'timeout' => TIMEOUT_S,
            'ignore_errors' => true, // return 4xx/5xx bodies instead of failing
        ],
    ]);

    $body = @file_get_contents($url, false, $context);
    if ($body === false) {
        $error = error_get_last()['message'] ?? '';
        if (stripos($error, 'timed out') !== false) {
            jsonError(504, 'The Translator API did not respond in time.');
        } else {
            jsonError(502, "Can't reach the Translator API at $apiBase. Is it running?");
        }
        return;
    }

    $status = 502;
    $contentType = 'application/octet-stream';
    foreach ($http_response_header as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) {
            $status = (int) $m[1];
        } elseif (stripos($line, 'Content-Type:') === 0) {
            $contentType = trim(substr($line, strlen('Content-Type:')));
        }
    }

    // WWW-Authenticate is not forwarded, so the browser never shows its own login popup.
    http_response_code($status);
    header("Content-Type: $contentType");
    echo $body;
}

function jsonError(int $status, string $message): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode(['error' => $message]);
}
