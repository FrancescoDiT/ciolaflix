type CspOptions = { nonce: string; mediaOrigins?: string; development?: boolean };

/** Accepts only full origins, so a wrong value cannot add other directives. */
function parseOrigins(value = ""): string[] {
  return value.split(/\s+/).filter((origin) => /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin));
}

export function contentSecurityPolicy({ nonce, mediaOrigins, development = false }: CspOptions): string {
  const media = parseOrigins(mediaOrigins);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : [])],
    // The style attributes of React and Radix cannot carry a nonce.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://image.tmdb.org"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...media, ...(development ? ["ws:"] : [])],
    "media-src": ["'self'", "blob:", ...media],
    "worker-src": ["'self'", "blob:"],
    "frame-src": ["https://www.youtube-nocookie.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
