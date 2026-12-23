type CspOptions = {
  nonce: string;
  mediaOrigins?: string;
  development?: boolean;
  /** Only the player pages can be put in a frame, and only by this site. */
  canBeFramed?: boolean;
};

/** Accepts only full origins, with or without the final slash, so a wrong value cannot add other directives. */
function parseOrigins(value = ""): string[] {
  return value.split(/\s+/).flatMap((entry) => /^(https?:\/\/[a-z0-9.-]+(?::\d+)?)\/?$/i.exec(entry)?.[1] ?? []);
}

export function contentSecurityPolicy({
  nonce,
  mediaOrigins,
  development = false,
  canBeFramed = false,
}: CspOptions): string {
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
    // The player pages of this site
    "frame-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": [canBeFramed ? "'self'" : "'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
