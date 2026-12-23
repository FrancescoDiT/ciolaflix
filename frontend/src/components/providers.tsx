"use client";

import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ThemeProvider } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api/errors";
import { announceSessionEnd, onSessionEndElsewhere } from "@/features/session/other-tabs";
import { onSessionLost } from "@/lib/api/session-fetch";
import { reloadPage } from "@/lib/hard-navigate";
import { queryKeys } from "@/lib/query-keys";

const MAX_RETRIES = 2;

function createQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Offline a request fails and says so, instead of waiting in silence. What is on the page is asked for again once it is back.
        networkMode: "always",
        refetchOnReconnect: true,
        // Retrying only helps with temporary failures, not with 4xx responses nor without a connection.
        retry: (failures, error) =>
          failures < MAX_RETRIES &&
          onlineManager.isOnline() &&
          !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
      // A change that waits for the connection looks saved, and is lost if the page closes in the meantime.
      mutations: { networkMode: "always" },
    },
  });
  // The rows of genres load by themselves as the page scrolls. They wait for the connection in their place: nobody asked for them,
  // and the page would fill with errors.
  queryClient.setQueryDefaults(["catalog", "genre"], { networkMode: "online" });
  return queryClient;
}

/** That of the page on show. Set by an effect, which the server never runs: there each request has its own. */
let shownClient: QueryClient | undefined;

export function Providers({ children, nonce }: { children: ReactNode; nonce?: string }) {
  const t = useTranslations("common");
  // A new language mounts everything again while the old page is still there. The data goes on to the new one, with the requests
  // that have yet to leave or to be answered.
  const [queryClient] = useState(() => shownClient ?? createQueryClient());

  useEffect(() => {
    shownClient = queryClient;
    return () => {
      shownClient = undefined;
    };
  }, [queryClient]);

  useEffect(
    () =>
      onSessionLost(() => {
        queryClient.setQueryData(queryKeys.session, null);
        queryClient.removeQueries({ queryKey: queryKeys.me });
        announceSessionEnd();
      }),
    [queryClient],
  );

  useEffect(
    () =>
      onSessionEndElsewhere(() => {
        // A full page load removes all user data from memory. A guest has nothing to lose.
        if (queryClient.getQueryData(queryKeys.session)) reloadPage();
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
