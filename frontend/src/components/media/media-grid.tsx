import { useTranslations } from "next-intl";
import { Children, useId, type ReactNode } from "react";

/** Il titolo non si vede, ma tiene in ordine la struttura per chi usa un lettore di schermo. */
export function MediaGrid({ children }: { children: ReactNode }) {
  const t = useTranslations("media");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {t("grid")}
      </h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
        {Children.map(children, (child) => (
          <li>{child}</li>
        ))}
      </ul>
    </section>
  );
}
