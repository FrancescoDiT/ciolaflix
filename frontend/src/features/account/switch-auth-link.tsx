"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { safeNext } from "@/features/session/safe-next";
import { Link } from "@/i18n/navigation";

/** Switches between login and sign-up without losing the page to return to. */
export function SwitchAuthLink({ to, children }: { to: "/login" | "/signup"; children: ReactNode }) {
  const next = safeNext(useSearchParams().get("next"));
  return (
    <Link
      href={next === "/" ? to : { pathname: to, query: { next } }}
      className="inline-block rounded-sm py-2.5 font-semibold underline underline-offset-4 hover:text-play"
    >
      {children}
    </Link>
  );
}
