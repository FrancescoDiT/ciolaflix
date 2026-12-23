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
    // A guest is not an error.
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
 * After login the profile's language applies, unless the user has just chosen one by hand: in that case the profile is
 * updated instead. GuestOnly, which watches the session, changes page and language.
 */
function useOpenSession() {
  const queryClient = useQueryClient();
  return async (profile: UserProfile) => {
    let user = profile;
    const chosen = chosenLocale();
    if (chosen && chosen !== profile.preferredLocale) {
      // The login succeeded anyway: if this update fails, the previous preference stays.
      user = await unwrap(api.PATCH("/me", { body: { preferredLocale: chosen }, params: csrf })).catch(() => profile);
    }
    queryClient.removeQueries({ queryKey: queryKeys.me });
    queryClient.setQueryData(queryKeys.session, user);
  };
}

/**
 * Waits for the initial session check, if still running. Its "guest" response, arriving after the login, would close the
 * session just opened.
 */
function useSessionCheck() {
  const queryClient = useQueryClient();
  return () => queryClient.ensureQueryData(sessionQuery).catch(() => null);
}

/** The contract requires the header, but sessionFetch writes its value when sending. */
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
    // A full page load removes all user data from memory.
    onSuccess: () => hardNavigate(getPathname({ href: "/", locale })),
  });
}
