import type { Problem } from "./types";

const API = "/api/v1";
const CSRF_COOKIE = "XSRF-TOKEN";
const CSRF_HEADER = "X-XSRF-TOKEN";
const REFRESH_LOCK = "ciolaflix-session-refresh";

type Listener = () => void;
const sessionLostListeners = new Set<Listener>();

/** Avvisa quando il refresh fallisce e la sessione è quindi chiusa. */
export function onSessionLost(listener: Listener): () => void {
  sessionLostListeners.add(listener);
  return () => sessionLostListeners.delete(listener);
}

function apiUrl(path: string) {
  return `${window.location.origin}${API}${path}`;
}

function readCsrfToken(): string | null {
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${CSRF_COOKIE}=`));
  return entry ? decodeURIComponent(entry.slice(CSRF_COOKIE.length + 1)) : null;
}

let pendingCsrf: Promise<void> | null = null;

/** Il cookie si legge a ogni scrittura: il server può cambiarlo o cancellarlo, per esempio dopo il login. */
export async function ensureCsrfToken(force = false): Promise<string> {
  const current = force ? null : readCsrfToken();
  if (current) return current;
  pendingCsrf ??= fetch(apiUrl("/auth/csrf"), { credentials: "same-origin" })
    .then(() => undefined)
    .finally(() => {
      pendingCsrf = null;
    });
  await pendingCsrf;
  return readCsrfToken() ?? "";
}

async function problemCode(response: Response): Promise<Problem["code"] | null> {
  if (!response.headers.get("Content-Type")?.includes("json")) return null;
  try {
    return ((await response.clone().json()) as Problem).code ?? null;
  } catch {
    return null;
  }
}

async function send(request: Request, forceCsrf = false): Promise<Response> {
  if (request.method === "GET") return fetch(request);
  const token = await ensureCsrfToken(forceCsrf);
  const headers = new Headers(request.headers);
  headers.set(CSRF_HEADER, token);
  return fetch(new Request(request, { headers }));
}

async function sendWithCsrfRetry(request: Request): Promise<Response> {
  const retry = request.clone();
  const response = await send(request);
  if (response.status === 403 && (await problemCode(response)) === "CSRF_INVALID") return send(retry, true);
  return response;
}

let pendingRefresh: Promise<Response> | null = null;

async function requestRefresh(): Promise<Response> {
  const response = await sendWithCsrfRetry(
    new Request(apiUrl("/auth/refresh"), { method: "POST", credentials: "same-origin" }),
  );
  if (response.status === 401) sessionLostListeners.forEach((listener) => listener());
  return response;
}

/**
 * Una sola richiesta di refresh alla volta: la promessa è condivisa nella scheda e il lock vale fra schede. Il refresh
 * token ruota a ogni uso, quindi due richieste contemporanee con lo stesso token chiuderebbero la sessione.
 */
function refreshSession(): Promise<Response> {
  pendingRefresh ??= Promise.resolve(
    typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request(REFRESH_LOCK, () => requestRefresh())
      : requestRefresh()
  ).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

export async function sessionFetch(request: Request): Promise<Response> {
  const isAuthCall = new URL(request.url).pathname.startsWith(`${API}/auth/`);
  const retry = request.clone();
  const response = await sendWithCsrfRetry(request);
  if (isAuthCall || response.status !== 401) return response;
  if ((await problemCode(response)) !== "UNAUTHENTICATED") return response;

  const refreshed = await refreshSession();
  if (refreshed.ok) return sendWithCsrfRetry(retry);
  // Solo un rifiuto esplicito significa "ospite". Un guasto temporaneo resta un guasto, non una disconnessione.
  return refreshed.status === 401 ? response : refreshed.clone();
}
