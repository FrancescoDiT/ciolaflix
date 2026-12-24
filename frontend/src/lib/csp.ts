type CspOptions = {
  nonce: string;
  streamingDomain?: string;
  development?: boolean;
};

const STREAMING_DOMAIN = /^([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d+)?)\/?$/i;

/** External streaming origin when configured as a bare domain (for example player.example.org), or null. */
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
  streamingDomain = "",
  development = false,
}: CspOptions): string {
  const playerOrigin = streamingOrigin(streamingDomain);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : [])],
    // The style attributes of React and Radix cannot carry a nonce.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://image.tmdb.org"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...(development ? ["ws:"] : [])],
    // Only the external player, when configured.
    "frame-src": [playerOrigin ?? "'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
