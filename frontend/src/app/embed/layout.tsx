import { cn } from "cn";
import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/fonts";
import { routing } from "@/i18n/routing";
import "../globals.css";

export const metadata: Metadata = { title: "Ciolaflix", robots: { index: false, follow: false } };

export const viewport: Viewport = { themeColor: "#150e38" };

/**
 * The player pages, shown in a frame by the title pages: only the video, always dark. A layout does not know the parameters of
 * the address, so the language of the content is set by the page.
 */
export default function EmbedLayout({ children }: LayoutProps<"/embed">) {
  return (
    <html lang={routing.defaultLocale} className={cn("dark", fontVariables)}>
      <body className="h-dvh overflow-hidden">{children}</body>
    </html>
  );
}
