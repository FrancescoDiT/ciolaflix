import { createTranslator, type Messages } from "next-intl";
import it from "../../messages/it.json";

/** Sostituisce next-intl/server, che fuori da un Server Component non funziona. */
export const serverIntl = {
  getLocale: async () => "it",
  getTranslations: async (namespace: keyof Messages) => createTranslator({ locale: "it", messages: it, namespace }),
};
