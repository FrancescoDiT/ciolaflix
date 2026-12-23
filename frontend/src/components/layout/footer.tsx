"use client";

import { useTranslations } from "next-intl";
import { Logo } from "./logo";
import { useIsAuthPage } from "./use-is-auth-page";

/** The year comes from the server, so the browser's clock cannot give a different one. */
export function Footer({ year }: { year: number }) {
  const t = useTranslations("footer");
  const isAuthPage = useIsAuthPage();
  if (isAuthPage) return null;
  return (
    <footer className="mt-20 border-t bg-card pb-(--bottom-bar)">
      <div className="page-gutter mx-auto max-w-7xl py-[clamp(2rem,4vw,3rem)] text-[0.95rem] text-muted-foreground">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-foreground">
            <Logo className="text-2xl" />{" "}
            <small className="font-display text-[0.8rem] font-extrabold text-time font-stretch-[115%]">2.0</small>
          </p>
          <p className="mt-4 text-balance">{t("tagline")}</p>
        </div>
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-4 border-t pt-6 max-lg:flex-col max-lg:items-center max-lg:text-center">
          <p>{t("rights", { year })}</p>
          <p lang="en">{t("madeBy")}</p>
        </div>
      </div>
    </footer>
  );
}
