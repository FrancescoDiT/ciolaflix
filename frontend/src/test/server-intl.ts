import { createTranslator, type Messages } from "next-intl";
import it from "../../messages/it.json";

/** Replaces next-intl/server, which does not work outside a Server Component. */
export const serverIntl = {
  getLocale: async () => "it",
  getTranslations: async (namespace: keyof Messages) => createTranslator({ locale: "it", messages: it, namespace }),
};
