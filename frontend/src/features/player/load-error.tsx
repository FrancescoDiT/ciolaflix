"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { PlayerNotice } from "./player-notice";

/** The video did not load. Without `onRetry`, trying again reloads the whole player page. */
export function LoadError({ onRetry = () => window.location.reload() }: { onRetry?: () => void }) {
  const t = useTranslations("player");
  return (
    <div role="alert" className="absolute inset-0">
      <PlayerNotice
        title={t("error")}
        text={t("errorText")}
        action={
          <Button variant="outline" onClick={onRetry}>
            {t("retry")}
          </Button>
        }
      />
    </div>
  );
}
