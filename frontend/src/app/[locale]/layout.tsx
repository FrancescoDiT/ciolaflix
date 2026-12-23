import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { Providers } from "@/components/providers";
import { bigShoulders, figtree } from "@/fonts";
import { routing } from "@/i18n/routing";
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
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
    { media: "(prefers-color-scheme: light)", color: "#f8f9fc" },
  ],
};

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "common" });
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    // next-themes scrive la classe del tema prima dell'idratazione.
    <html lang={locale} className={`${bigShoulders.variable} ${figtree.variable}`} suppressHydrationWarning>
      <body className="flex min-h-svh flex-col">
        <NextIntlClientProvider>
          <Providers nonce={nonce}>
            <a
              href="#content"
              className="fixed top-3 left-3 z-50 -translate-y-20 rounded-full bg-foreground px-5 py-2.5 font-semibold text-background transition focus:translate-y-0"
            >
              {t("skipToContent")}
            </a>
            <Navbar />
            {/* Alto almeno quanto lo schermo: il piè di pagina non si vede saltare mentre arrivano i contenuti. */}
            <main id="content" tabIndex={-1} className="min-h-svh flex-1 outline-none">
              {children}
            </main>
            <Footer />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
