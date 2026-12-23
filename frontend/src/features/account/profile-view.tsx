"use client";

import { BookmarkIcon, HeartIcon, PlayCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { MediaCard } from "@/components/media/media-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProgressCard } from "@/features/library/progress-card";
import { useSavedList } from "@/features/library/use-library";
import { useProgressList } from "@/features/library/use-progress";
import { useRouter } from "@/i18n/navigation";
import type { SavedList } from "@/lib/query-keys";
import { LibraryTab } from "./library-tab";
import { ProtectedPage } from "./protected-page";

const TABS = ["favorites", "watchlist", "progress"] as const;
const ICONS = { favorites: HeartIcon, watchlist: BookmarkIcon } as const;

function SavedTab({ list }: { list: SavedList }) {
  const t = useTranslations("profile");
  const [page, setPage] = useState(1);
  return (
    <LibraryTab
      query={useSavedList(list, page)}
      page={page}
      onPageChange={setPage}
      empty={{ icon: ICONS[list], title: t(`${list}Empty`), text: t(`${list}EmptyText`) }}
      renderItem={(media) => <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />}
    />
  );
}

function ProgressTab() {
  const t = useTranslations("profile");
  const [page, setPage] = useState(1);
  return (
    <LibraryTab
      query={useProgressList(page)}
      page={page}
      onPageChange={setPage}
      empty={{ icon: PlayCircleIcon, title: t("progressEmpty"), text: t("progressEmptyText") }}
      renderItem={(item) => <ProgressCard key={`${item.media.mediaType}-${item.media.tmdbId}`} item={item} />}
    />
  );
}

export function ProfileView() {
  const t = useTranslations("profile");
  const router = useRouter();
  const requested = useSearchParams().get("tab");
  const tab = TABS.find((name) => name === requested) ?? "favorites";

  return (
    <ProtectedPage>
      {(user) => (
        <>
          <PageHeader title={t("greeting", { name: user.firstName })} />
          <Tabs
            value={tab}
            onValueChange={(value) => router.replace(`/profile?tab=${value}`, { scroll: false })}
            className="page-gutter gap-8"
          >
            <TabsList aria-label={t("lists")} className="h-auto! max-w-full flex-wrap justify-start">
              <TabsTrigger value="favorites" className="min-h-10 px-4">{t("favorites")}</TabsTrigger>
              <TabsTrigger value="watchlist" className="min-h-10 px-4">{t("watchlist")}</TabsTrigger>
              <TabsTrigger value="progress" className="min-h-10 px-4">{t("continueWatching")}</TabsTrigger>
            </TabsList>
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
        </>
      )}
    </ProtectedPage>
  );
}
