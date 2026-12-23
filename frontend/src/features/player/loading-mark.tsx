import { cn } from "cn";
import { LoaderCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/** Over the video, or in its place while the player page has yet to arrive. */
export function LoadingMark({ className }: { className?: string }) {
  const t = useTranslations("player");
  return (
    <div role="status" className={cn("pointer-events-none absolute inset-0 grid place-items-center", className)}>
      <span className="grid size-16 place-items-center rounded-lg bg-background">
        <LoaderCircleIcon aria-hidden="true" className="size-8 animate-spin" />
        <span className="sr-only">{t("loading")}</span>
      </span>
    </div>
  );
}
