"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DotGrid } from "@/components/react-bits/dot-grid";
import { usePendingSave } from "@/features/session/pending-save";

/** Why the guest is here: the title they were saving, or else the ordinary introduction of the page. */
export function AuthReason({ children }: { children: ReactNode }) {
  const t = useTranslations("auth");
  const pending = usePendingSave();
  if (!pending) return children;
  return t.rich(`saveReason.${pending.list}`, {
    title: pending.media.title,
    b: (title) => <strong className="font-semibold text-foreground">{title}</strong>,
  });
}

/** The dots draw the heart or the bookmark that was pressed. */
export function AuthDots() {
  const pending = usePendingSave();
  if (!pending) return <DotGrid figure="play" />;
  return <DotGrid figure={pending.list === "favorites" ? "heart" : "bookmark"} />;
}
