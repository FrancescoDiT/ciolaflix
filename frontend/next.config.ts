import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// In development and in the e2e tests Next.js forwards the API calls; in the full system the reverse proxy does.
const forwardApi = process.env.NODE_ENV === "development" || process.env.API_REWRITE === "1";
const backendUrl = process.env.BACKEND_INTERNAL_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  output: "standalone",
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Internal pages are called page.dev.tsx and exist only in development.
  pageExtensions: process.env.NODE_ENV === "development" ? ["tsx", "ts", "dev.tsx"] : ["tsx", "ts"],
  poweredByHeader: false,
  agentRules: false,
  // The badge would sit on the play button, once in the page and once in the player's frame. Errors are still shown.
  devIndicators: false,
  experimental: { agentUpgrade: false },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" }],
    // No file asked of TMDB is wider than 1280 px. The larger sizes of the default list would only be copies of it.
    deviceSizes: [640, 750, 828, 1080, 1200],
    // TMDB files never change for a given path.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async rewrites() {
    return forwardApi
      ? [{ source: "/api/v1/:path*", destination: `${backendUrl}/api/v1/:path*` }]
      : [];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // The player pages are shown in a frame by the title pages. The last value given for a header applies.
      { source: "/embed/:path*", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
