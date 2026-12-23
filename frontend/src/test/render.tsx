import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import type { AppLocale } from "@/lib/api/types";
import en from "../../messages/en.json";
import it from "../../messages/it.json";

export const messages = { it, en };

/** Mounts a component with the same providers as the layout. */
export function renderApp(ui: ReactNode, { locale = "it" }: { locale?: AppLocale } = {}) {
  const user = userEvent.setup();
  const view = render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Europe/Rome">
        <Providers>{children}</Providers>
      </NextIntlClientProvider>
    ),
  });
  return { user, ...view };
}
