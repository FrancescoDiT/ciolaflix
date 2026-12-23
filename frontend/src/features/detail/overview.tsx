"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** In characters. Anything longer takes more than four lines, however wide the column is. */
const LONG = 340;

/** On wide screens a long one is cut to four lines, so that the title and the buttons stay beside the image. */
export function Overview({ text }: { text: string }) {
  const t = useTranslations("detail");
  const [isWhole, setIsWhole] = useState(false);
  const isLong = text.length > LONG;
  return (
    <div className="max-w-[56ch] text-lg leading-normal">
      <p className={cn("text-pretty", isLong && !isWhole && "lg:line-clamp-4")}>{text}</p>
      {isLong ? (
        <Button variant="link" onClick={() => setIsWhole((current) => !current)} className="h-11 px-0 underline hover:no-underline max-lg:hidden">
          {t(isWhole ? "readLess" : "readMore")}
        </Button>
      ) : null}
    </div>
  );
}
