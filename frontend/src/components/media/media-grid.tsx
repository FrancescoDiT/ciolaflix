import { useTranslations } from "next-intl";
import { Children, useId, type ReactNode } from "react";

/**
 * The heading is not visible, but it keeps the structure in order for screen reader users. Wide cards get wider columns. The list
 * is isolated for the plates behind the images.
 */
export function MediaGrid({ children }: { children: ReactNode }) {
  const t = useTranslations("media");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {t("grid")}
      </h2>
      <ul className="isolate grid [--title-room:2] grid-cols-2 gap-x-4 gap-y-8 has-data-wide:grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] sm:has-data-wide:grid-cols-[repeat(auto-fill,minmax(17rem,1fr))]">
        {Children.map(children, (child) => (
          <li>{child}</li>
        ))}
      </ul>
    </section>
  );
}
