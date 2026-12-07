export type Settings = {
  baseUrl: string; // e.g. http://192.168.1.19:8080/Translator-1.0-SNAPSHOT
  username: string;
  password: string;
};

export type TranslateResponse = {
  text: string;
  targetLanguage: string;
  translation: string;
};

export class ApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

// UTF-8 safe base64 (credentials may contain non-ASCII characters).
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(input: string): string {
  const bytes = Array.from(new TextEncoder().encode(input));
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += b === undefined ? '=' : B64[(n >> 6) & 63];
    out += c === undefined ? '=' : B64[n & 63];
  }
  return out;
}

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Identifiants invalides. Vérifiez les paramètres.',
  502: 'Le service de traduction a renvoyé une erreur (502).',
  503: 'Service de traduction indisponible (503).',
  504: 'Le service de traduction a mis trop de temps à répondre (504).',
};

export async function translate(text: string, settings: Settings): Promise<TranslateResponse> {
  const url = `${settings.baseUrl.replace(/\/+$/, '')}/api/translate`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${base64(`${settings.username}:${settings.password}`)}`,
      },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
  } catch (e) {
    throw new ApiError(
      controller.signal.aborted
        ? 'Délai dépassé : le serveur ne répond pas.'
        : `Impossible de joindre ${url}. Vérifiez l'adresse du serveur.`,
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.ok) return (await res.json()) as TranslateResponse;

  let message = STATUS_MESSAGES[res.status];
  try {
    const body = await res.json();
    if (body?.error) message = body.error;
  } catch {
    // non-JSON error body (e.g. 401 HTML page)
  }
  throw new ApiError(message ?? `Erreur serveur (${res.status}).`, res.status);
}
