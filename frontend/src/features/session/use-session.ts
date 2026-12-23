"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { getPathname } from "@/i18n/navigation";
import { api, csrf } from "@/lib/api/browser";
import { ApiError, unwrap } from "@/lib/api/errors";
import type { LoginRequest, SignupRequest, UserProfile } from "@/lib/api/types";
import { hardNavigate } from "@/lib/hard-navigate";
import { queryKeys } from "@/lib/query-keys";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { rememberProgress } from "@/features/library/progress-hint";
import { sendRemovals } from "@/features/library/removed-progress";
import { sendSaved } from "@/features/library/send-saved";
import { chosenLocale } from "@/features/locale/chosen-locale";
import { announceSessionEnd } from "./other-tabs";
import { forgetSave, usePendingSave } from "./pending-save";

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

type Session =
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

/** Saves the title for which a guest was sent to the login page, and says whether it worked. */
function useSavePending() {
  const t = useTranslations("auth");
  const pending = usePendingSave();
  return async () => {
    if (!pending) return;
    const { list, media } = pending;
    forgetSave();
    try {
      await sendSaved(list, media, true);
      toast.success(t(`saved.${list}`, { title: media.title }));
    } catch {
      // The login succeeded anyway.
      toast.error(t("notSaved", { title: media.title }));
    }
  };
}

/**
 * After login the profile's language applies, unless the user has just chosen one by hand: in that case the profile is
 * updated instead. GuestOnly, which watches the session, changes page and language.
 */
function useOpenSession() {
  const queryClient = useQueryClient();
  const savePending = useSavePending();
  return async (profile: UserProfile) => {
    let user = profile;
    const chosen = chosenLocale();
    if (chosen && chosen !== profile.preferredLocale) {
      // The login succeeded anyway: if this update fails, the previous preference stays.
      user = await unwrap(api.PATCH("/me", { body: { preferredLocale: chosen }, params: csrf })).catch(() => profile);
    }
    // Before the session is announced: the page that opens reads the lists with the title already in them.
    await savePending();
    queryClient.removeQueries({ queryKey: queryKeys.me });
    queryClient.setQueryData(queryKeys.session, user);
  };
}

/**
 * Login or sign-up, unless another tab has logged in while this one still showed a guest. New cookies would replace those of that
 * tab, which would go on showing its user and would save into the account of this one. GuestOnly then leads on with the session
 * that is there. The question also waits for the first check of the page, whose "guest" would close the session just opened.
 */
function useEnter<Body>(send: (body: Body) => Promise<UserProfile>) {
  const t = useTranslations("auth");
  const queryClient = useQueryClient();
  const openSession = useOpenSession();
  return useMutation({
    mutationFn: async (body: Body) => {
      // If it fails it is not tried again: the login itself says if the server is not there.
      const current = await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0, retry: false }).catch(() => null);
      if (current) toast.info(t("alreadyIn", { email: current.email }));
      else await openSession(await send(body));
    },
    // What was sent does not stay in memory once the form is gone.
    gcTime: 0,
  });
}

export function useLogin() {
  return useEnter((body: LoginRequest) => unwrap(api.POST("/auth/login", { body, params: csrf })));
}

export function useSignup() {
  const locale = useLocale();
  return useEnter((body: Omit<SignupRequest, "preferredLocale">) =>
    unwrap(api.POST("/auth/signup", { body: { ...body, preferredLocale: locale }, params: csrf })),
  );
}

export function useLogout() {
  const locale = useLocale();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await sendRemovals(queryClient);
      return unwrap(api.POST("/auth/logout", { params: csrf }));
    },
    // A full page load removes all user data from memory.
    onSuccess: () => {
      rememberProgress(false);
      announceSessionEnd();
      hardNavigate(getPathname({ href: "/", locale }));
    },
  });
}
