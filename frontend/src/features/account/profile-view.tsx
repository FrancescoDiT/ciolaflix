"use client";

import { cn } from "cn";
import { LogOutIcon, SettingsIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MediaCard } from "@/components/media/media-card";
import { CountUp } from "@/components/react-bits/count-up";
import { FittedTitle } from "@/components/titles/fitted-title";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { ProgressCard } from "@/features/library/progress-card";
import { useSavedList } from "@/features/library/use-library";
import { useProgressList } from "@/features/library/use-progress";
import { useLogout } from "@/features/session/use-session";
import { getPathname, Link } from "@/i18n/navigation";
import type { MediaSummary, UserProfile } from "@/lib/api/types";
import { initialsOf } from "@/lib/initials";
import type { SavedList } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";
import { ActionButton } from "./action-button";
import { LibraryTab } from "./library-tab";
import { ProtectedPage } from "./protected-page";

const TABS = ["favorites", "watchlist", "progress"] as const;
/** What an empty list draws, and where it sends the user. */
const EMPTY = {
  favorites: { figure: "heart", href: "/movies" },
  watchlist: { figure: "bookmark", href: "/tv" },
  progress: { figure: "play", href: "/" },
} as const;

function useEmptyTexts(list: (typeof TABS)[number]) {
  const t = useTranslations("profile");
  return { ...EMPTY[list], title: t(`${list}Empty`), text: t(`${list}EmptyText`), action: t(`${list}EmptyAction`) };
}

/** Card that leaves the list when its heart or its bookmark is pressed again. */
function SavedCard({ media, list }: { media: MediaSummary; list: SavedList }) {
  const ref = useRef<HTMLDivElement>(null);

  // The keyboard focus moves to the title next to it, or to the tab after the last one, instead of going back to the top of the page.
  useLayoutEffect(() => {
    const item = ref.current?.closest("li");
    return () => {
      if (!item?.contains(document.activeElement)) return;
      const neighbour = item.nextElementSibling ?? item.previousElementSibling;
      const target = neighbour?.querySelector("a") ?? item.closest<HTMLElement>("[role=tabpanel]");
      // Later, because when the whole page changes the target leaves too, and focusing it does nothing.
      queueMicrotask(() => target?.focus());
    };
  }, []);

  return (
    <div ref={ref} className="contents">
      <MediaCard media={media} touchList={list} />
    </div>
  );
}

function SavedTab({ list }: { list: SavedList }) {
  const [page, setPage] = useState(1);
  return (
    <LibraryTab
      query={useSavedList(list, page)}
      page={page}
      onPageChange={setPage}
      empty={useEmptyTexts(list)}
      renderItem={(media) => <SavedCard key={`${media.mediaType}-${media.tmdbId}`} media={media} list={list} />}
    />
  );
}

function ProgressTab() {
  const [page, setPage] = useState(1);
  return (
    <LibraryTab
      isWide
      query={useProgressList(page)}
      page={page}
      onPageChange={setPage}
      empty={useEmptyTexts("progress")}
      renderItem={(item) => <ProgressCard key={`${item.media.mediaType}-${item.media.tmdbId}`} item={item} />}
    />
  );
}

function AccountActions({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const logout = useLogout();
  const errorMessage = useErrorMessage();
  // On phones they share one line with the initials.
  const style = "max-sm:px-3.5 max-sm:[&_svg]:hidden";
  return (
    <div className={cn("flex flex-wrap gap-1.5 sm:gap-2", className)}>
      <Button asChild variant="secondary" className={style}>
        <Link href="/settings">
          <SettingsIcon aria-hidden="true" /> {t("settings")}
        </Link>
      </Button>
      <ActionButton
        variant="secondary"
        className={style}
        isOff={logout.isPending}
        onClick={() => logout.mutate(undefined, { onError: (error) => toast.error(errorMessage(error)) })}
      >
        <LogOutIcon aria-hidden="true" /> {t("logout")}
      </ActionButton>
    </div>
  );
}

function ProfileHeader({ user }: { user: UserProfile }) {
  return (
    <header className="page-gutter grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-5 pt-28 pb-10 sm:gap-x-8 sm:pt-32">
      <Avatar aria-hidden="true" className="size-20 rounded-xl sm:row-span-2 sm:size-32 sm:rounded-2xl lg:size-40">
        <AvatarFallback className="font-display text-4xl font-black sm:text-6xl lg:text-7xl">{initialsOf(user)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 max-sm:col-span-2 sm:self-end">
        <FittedTitle as="h1" title={`${user.firstName} ${user.lastName}`} />
        <p className="mt-3 text-lg break-words text-muted-foreground">{user.email}</p>
      </div>
      <AccountActions className="max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-end sm:self-start" />
    </header>
  );
}

/** The number arrives after the page: its line is already there. */
function TabLabel({ name, count }: { name: string; count: number | undefined }) {
  return (
    <span className="flex flex-col-reverse items-center gap-1 py-2 sm:px-2">
      <span>{name}</span>{" "}
      <span className="h-7 font-display text-[1.65rem] leading-7 font-black">{count === undefined ? null : <CountUp value={count} />}</span>
    </span>
  );
}

function Lists() {
  const t = useTranslations("profile");
  const locale = useLocale();
  const requested = useSearchParams().get("tab");
  const tab = TABS.find((name) => name === requested) ?? "favorites";
  // The first page of each list says how many titles there are, and is ready when its tab opens.
  const counts = {
    favorites: useSavedList("favorites", 1).data?.totalItems,
    watchlist: useSavedList("watchlist", 1).data?.totalItems,
    progress: useProgressList(1).data?.totalItems,
  };
  // Only the address changes. The router would ask the server for the same page first, and the tab would open late.
  const open = (name: string) => window.history.replaceState(null, "", getPathname({ href: { pathname: "/profile", query: { tab: name } }, locale }));

  return (
    <Tabs value={tab} onValueChange={open} className="page-gutter gap-8">
      <TabsList
        aria-label={t("lists")}
        tabs={TABS.map((name) => ({ value: name, label: <TabLabel name={t(name)} count={counts[name]} /> }))}
        value={tab}
        onValueChange={open}
        className="max-sm:w-full"
      />
      <TabsContent value="favorites">
        <SavedTab list="favorites" />
      </TabsContent>
      <TabsContent value="watchlist">
        <SavedTab list="watchlist" />
      </TabsContent>
      <TabsContent value="progress">
        <ProgressTab />
      </TabsContent>
    </Tabs>
  );
}

export function ProfileView() {
  return (
    <ProtectedPage>
      {(user) => (
        <>
          <ProfileHeader user={user} />
          <Lists />
        </>
      )}
    </ProtectedPage>
  );
}
