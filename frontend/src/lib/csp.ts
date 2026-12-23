type CspOptions = {
  nonce: string;
  mediaOrigins?: string;
  streamingDomain?: string;
  development?: boolean;
  /** Only the player pages can be put in a frame, and only by this site. */
  canBeFramed?: boolean;
};

const STREAMING_DOMAIN = /^([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d+)?)\/?$/i;

/** Accepts only full origins, with or without the final slash, so a wrong value cannot add other directives. */
function parseOrigins(value = ""): string[] {
  return value.split(/\s+/).flatMap((entry) => /^(https?:\/\/[a-z0-9.-]+(?::\d+)?)\/?$/i.exec(entry)?.[1] ?? []);
}

/** External streaming origin when configured as a bare domain (for example player.example.org), or null for the local player. */
export function streamingOrigin(domain: string | undefined = process.env.NEXT_PUBLIC_STREAMING_DOMAIN): string | null {
  const host = STREAMING_DOMAIN.exec(domain?.trim() ?? "")?.[1];
  if (!host || host.includes("..")) return null;
  try {
    const url = new URL(`https://${host}`);
    return url.origin !== "null" && url.pathname === "/" ? url.origin : null;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy({
  nonce,
  mediaOrigins,
  streamingDomain = "",
  development = false,
  canBeFramed = false,
}: CspOptions): string {
  const media = parseOrigins(mediaOrigins);
  const playerOrigin = streamingOrigin(streamingDomain);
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
    // The player pages of this site, and the external player when configured.
    "frame-src": ["'self'", ...(playerOrigin ? [playerOrigin] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": [canBeFramed ? "'self'" : "'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
