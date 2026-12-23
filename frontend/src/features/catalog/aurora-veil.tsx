"use client";

import { cn } from "cn";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Aurora = dynamic(() => import("@/components/react-bits/aurora"), { ssr: false });

const WIDE_SCREEN = "(min-width: 48rem)";

/**
 * Carica l'effetto solo quando la pagina è già pronta: non deve ritardare contenuti e interazione. Sui telefoni resta
 * una sfumatura ferma, che non consuma processore né batteria.
 */
export function AuroraVeil({ className }: { className?: string }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!window.matchMedia(WIDE_SCREEN).matches) return undefined;
    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(() => setReady(true), 1200);
      return () => clearTimeout(timer);
    }
    const handle = requestIdleCallback(() => setReady(true), { timeout: 4000 });
    return () => cancelIdleCallback(handle);
  }, []);

  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-0 -z-10 fade-y", className)}>
      <div className="size-full bg-brand opacity-50 md:hidden" />
      {ready ? <Aurora className="size-full" /> : null}
    </div>
  );
}
