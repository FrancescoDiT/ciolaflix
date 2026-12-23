import { cn } from "cn";
import type { ReactNode } from "react";
import { titleLanguage } from "@/components/titles/title-language";
import { Link } from "@/i18n/navigation";
import type { MediaSummary } from "@/lib/api/types";

/**
 * With the mouse, a solid square over the image: the area to press is 44 px, larger than the square. On touch screens, where it
 * is always visible, only the icon beside the title: nothing covers the image, which often has the title in it.
 */
export const cardActionClass =
  "relative grid size-9 shrink-0 place-items-center rounded-sm bg-ink text-paper transition-colors before:absolute before:-inset-1 hover:bg-plum focus-visible:-outline-offset-5 focus-visible:outline-current touch:size-11 touch:bg-transparent touch:text-foreground";

/**
 * Room for all the lines the title can take, also when it is short: a row has the same height as its skeleton. In a grid, where few
 * titles take the third and only make their own line of cards taller, there is room for two.
 */
export const cardTextClass = (isWide: boolean) =>
  cn("mt-3 min-h-[calc(var(--title-room,var(--title-lines))*1.375rem+1.5rem)]", isWide && "[--title-lines:2]");

type CardFrameProps = {
  media: Pick<MediaSummary, "mediaType" | "title">;
  href: string;
  image: ReactNode;
  isWide?: boolean;
  /** Line under the title. */
  details: ReactNode;
  /** Only one of them on touch screens. */
  actions: ReactNode;
};

/**
 * What the cards of a title share. The title is the link, stretched over the whole card. The buttons stay outside it and appear
 * with the mouse and with the keyboard; on touch screens there is room for one, always visible.
 */
export function CardFrame({ media, href, image, isWide = false, details, actions }: CardFrameProps) {
  return (
    <article
      data-wide={isWide || undefined}
      className="group/card relative h-full rounded-art outline-offset-3 outline-ring has-[a:focus-visible]:outline-3"
    >
      <div
        className={cn(
          "plates group-hover/card:[--lift:1] group-has-focus-visible/card:[--lift:1]",
          media.mediaType === "movie" ? "[--plate:var(--color-film)]" : "[--plate:var(--color-show)]",
        )}
      >
        <div className={cn("relative overflow-hidden rounded-art bg-card", isWide ? "aspect-video" : "aspect-2/3")}>{image}</div>
      </div>
      <div className={cn(cardTextClass(isWide), "touch:flex touch:flex-col")}>
        <h3 className="line-clamp-(--title-lines) leading-snug font-semibold hyphenate-long-words wrap-break-word">
          <span {...titleLanguage(media.title)} className="block text-left">
            {/* Only the first line leaves room for the icon. */}
            <span aria-hidden="true" className="float-right hidden h-5 w-7 touch:block" />
            <Link href={href} className="outline-none after:absolute after:inset-0">
              {/* Over the area to press of the icon, which is larger than the icon and reaches the second line. */}
              <span className="relative z-20">{media.title}</span>
            </Link>
          </span>
        </h3>
        {/* On touch screens, without a top of its own, it starts where the text does: in line with the first line of the title. */}
        <div className="absolute top-2 right-2 z-10 flex flex-col gap-2 not-touch:*:opacity-0 *:group-has-focus-visible/card:opacity-100 *:group-hover/card:opacity-100 touch:top-auto touch:-right-3 touch:-mt-[11px]">
          {actions}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 text-sm text-muted-foreground max-[22.5rem]:gap-x-1.5 max-[22.5rem]:text-[0.8125rem]">{details}</p>
      </div>
    </article>
  );
}
