"use client";

import { PlayIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Backdrop } from "@/components/media/backdrop";
import { Button } from "@/components/ui/button";

type TrailerPlayerProps = { title: string; youtubeKey: string; backdropPath: string | null };

/** YouTube si carica solo dopo il clic: prima di allora nessun dato lascia il sito. */
export function TrailerPlayer({ title, youtubeKey, backdropPath }: TrailerPlayerProps) {
  const t = useTranslations("player");
  const locale = useLocale();
  const [isActive, setIsActive] = useState(false);

  if (isActive) {
    const params = new URLSearchParams({ autoplay: "1", rel: "0", hl: locale });
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeKey)}?${params}`}
        title={t("trailerFrame", { title })}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        className="size-full border-0"
      />
    );
  }

  return (
    <div className="dark relative isolate grid size-full place-items-center overflow-hidden bg-black px-4 text-white">
      <Backdrop path={backdropPath} />
      <div className="space-y-4 text-center">
        <Button variant="brand" size="lg" onClick={() => setIsActive(true)}>
          <PlayIcon aria-hidden="true" className="fill-current" />
          {t("trailerPlay")}
        </Button>
        <p className="font-medium">{t("trailerNotice")}</p>
        <p className="text-sm">{t("trailerPrivacy")}</p>
      </div>
    </div>
  );
}
