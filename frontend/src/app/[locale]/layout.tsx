import { cn } from "cn";
import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { BottomBar } from "@/components/layout/main-nav";
import { Navbar } from "@/components/layout/navbar";
import { Providers } from "@/components/providers";
import { fontVariables } from "@/fonts";
import { routing } from "@/i18n/routing";
import { streamingOrigin } from "@/lib/csp";
import "../globals.css";

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: { default: t("siteName"), template: `%s | ${t("siteName")}` },
    description: t("description"),
    robots: { index: false, follow: false },
    icons: [16, 32, 48].map((size) => ({ url: `/favicon-${size}x${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
  };
}

export const viewport: Viewport = {
  // The page also covers the area of the notch and of the home indicator: bars and root element keep clear of it.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#150e38" },
    { media: "(prefers-color-scheme: light)", color: "#f7f5ff" },
  ],
};

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "common" });
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const origin = streamingOrigin();

  return (
    // next-themes writes the theme class before hydration.
    <html
      lang={locale}
      className={cn(
        fontVariables,
        "scroll-pb-[calc(var(--bottom-bar)+1.75rem)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] short:scroll-pt-6",
      )}
      suppressHydrationWarning
    >
      <body className="relative flex min-h-svh flex-col">
        <NextIntlClientProvider>
          <Providers nonce={nonce} streamingOrigin={origin}>
            <a
              href="#content"
              className="fixed top-3 left-3 z-50 -translate-y-20 rounded-lg bg-foreground px-5 py-2.5 font-semibold text-background transition focus:translate-y-0"
            >
              {t("skipToContent")}
            </a>
            <Navbar />
            {/* At least as tall as the screen: the footer is not seen jumping while content arrives. */}
            <main id="content" tabIndex={-1} className="min-h-svh flex-1">
              {children}
            </main>
            <Footer year={new Date().getFullYear()} />
            <BottomBar />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
