"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { getPathname } from "@/i18n/navigation";
import { api } from "@/lib/api/browser";
import { ApiError, unwrap } from "@/lib/api/errors";
import type { LoginRequest, SignupRequest, UserProfile } from "@/lib/api/types";
import { hardNavigate } from "@/lib/hard-navigate";
import { queryKeys } from "@/lib/query-keys";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { chosenLocale } from "@/features/locale/chosen-locale";

async function fetchSession(): Promise<UserProfile | null> {
  try {
    return await unwrap(api.GET("/me"));
  } catch (error) {
    // Un ospite non è un errore.
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED") return null;
    throw error;
  }
}

export const sessionQuery = queryOptions({ queryKey: queryKeys.session, queryFn: fetchSession, staleTime: 5 * 60_000 });

export type Session =
  | { status: "loading"; user: null }
  | { status: "guest"; user: null }
  | { status: "error"; user: null; error: unknown; retry: () => void }
  | { status: "user"; user: UserProfile };

export function useSession(): Session {
  const isHydrated = useIsHydrated();
  const query = useQuery(sessionQuery);
  if (!isHydrated) return { status: "loading", user: null };
  if (query.data) return { status: "user", user: query.data };
  if (query.data === null) return { status: "guest", user: null };
  if (query.isError) return { status: "error", user: null, error: query.error, retry: () => void query.refetch() };
  return { status: "loading", user: null };
}

/**
 * Dopo l'accesso vale la lingua del profilo, a meno che l'utente non ne abbia appena scelta una a mano: in quel caso è
 * il profilo ad aggiornarsi. Il cambio di pagina e di lingua lo fa GuestOnly, che osserva la sessione.
 */
function useOpenSession() {
  const queryClient = useQueryClient();
  return async (profile: UserProfile) => {
    let user = profile;
    const chosen = chosenLocale();
    if (chosen && chosen !== profile.preferredLocale) {
      // L'accesso è riuscito comunque: se questo aggiornamento fallisce, resta la preferenza precedente.
      user = await unwrap(api.PATCH("/me", { body: { preferredLocale: chosen }, params: csrf })).catch(() => profile);
    }
    queryClient.removeQueries({ queryKey: queryKeys.me });
    queryClient.setQueryData(queryKeys.session, user);
  };
}

/**
 * Aspetta il controllo iniziale della sessione, se è ancora in corso. La sua risposta "ospite", arrivando dopo l'accesso,
 * chiuderebbe la sessione appena aperta.
 */
function useSessionCheck() {
  const queryClient = useQueryClient();
  return () => queryClient.ensureQueryData(sessionQuery).catch(() => null);
}

/** Il contratto richiede l'header, ma il suo valore lo scrive sessionFetch al momento dell'invio. */
export const csrf = { header: { "X-XSRF-TOKEN": "" } };

export function useLogin() {
  const openSession = useOpenSession();
  const sessionChecked = useSessionCheck();
  return useMutation({
    mutationFn: async (body: LoginRequest) => {
      await sessionChecked();
      return unwrap(api.POST("/auth/login", { body, params: csrf }));
    },
    onSuccess: openSession,
  });
}

export function useSignup() {
  const openSession = useOpenSession();
  const sessionChecked = useSessionCheck();
  const locale = useLocale();
  return useMutation({
    mutationFn: async (body: Omit<SignupRequest, "preferredLocale">) => {
      await sessionChecked();
      return unwrap(api.POST("/auth/signup", { body: { ...body, preferredLocale: locale }, params: csrf }));
    },
    onSuccess: openSession,
  });
}

export function useLogout() {
  const locale = useLocale();
  return useMutation({
    mutationFn: () => unwrap(api.POST("/auth/logout", { params: csrf })),
    // Un caricamento completo elimina dalla memoria ogni dato dell'utente.
    onSuccess: () => hardNavigate(getPathname({ href: "/", locale })),
  });
}
