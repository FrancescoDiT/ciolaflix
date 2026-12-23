"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ThemeProvider } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api/errors";
import { onSessionLost } from "@/lib/api/session-fetch";
import { queryKeys } from "@/lib/query-keys";

const MAX_RETRIES = 2;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Riprovare serve solo per i guasti temporanei, non per le risposte 4xx.
        retry: (failures, error) =>
          failures < MAX_RETRIES && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

export function Providers({ children, nonce }: { children: ReactNode; nonce?: string }) {
  const t = useTranslations("common");
  const [queryClient] = useState(createQueryClient);

  useEffect(
    () =>
      onSessionLost(() => {
        queryClient.setQueryData(queryKeys.session, null);
        queryClient.removeQueries({ queryKey: queryKeys.me });
      }),
    [queryClient],
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange nonce={nonce}>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster position="bottom-center" containerAriaLabel={t("notifications")} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
