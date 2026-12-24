"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { SearchIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { TmdbImage } from "@/components/media/tmdb-image";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { MediaSummary } from "@/lib/api/types";
import { mediaHref } from "@/lib/media-href";
import { MAX_QUERY_LENGTH } from "@/lib/params";
import { queryKeys } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { barBlock } from "./bar-block";
import { searchHref } from "./search-field";
import { TrendingOptions, useTrending } from "./trending-options";
import { useIsAuthPage } from "./use-is-auth-page";

const DEBOUNCE_MS = 250;
const MAX_RESULTS = 8;
/** Posters lie side by side: these keys do there what the other two do in a list. */
const SIDEWAYS_KEYS: Record<string, string> = { ArrowLeft: "ArrowUp", ArrowRight: "ArrowDown" };

/** Empty in the HTML from the server, which does not know the keyboard. */
function useShortcutHint() {
  if (!useIsHydrated()) return "";
  return navigator.userAgent.includes("Mac") ? "⌘K" : "Ctrl K";
}

function useTitleSearch(query: string) {
  const locale = useLocale();
  const [settledQuery, setSettledQuery] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setSettledQuery(query), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const search = useQuery({
    queryKey: queryKeys.search(locale, settledQuery),
    queryFn: ({ signal }) => unwrap(api.GET("/catalog/search", { params: { query: { q: settledQuery, locale } }, signal })),
    enabled: settledQuery !== "",
    placeholderData: keepPreviousData,
  });
  return { ...search, isSearching: query !== settledQuery || search.isFetching };
}

function ResultItem({ media, onSelect }: { media: MediaSummary; onSelect: () => void }) {
  const t = useTranslations("media");
  return (
    <CommandItem value={`${media.mediaType}-${media.tmdbId}`} onSelect={onSelect}>
      <span className="relative h-15 w-10 shrink-0 overflow-hidden rounded-sm">
        <TmdbImage path={media.posterPath} kind="poster" sizes="40px" />
      </span>
      <span className="min-w-0 space-y-1">
        <span className="line-clamp-2 leading-tight font-semibold">{media.title}</span>
        <span className="flex items-center gap-2 text-sm">
          <span
            className={cn(
              "rounded-sm px-2 font-semibold",
              media.mediaType === "movie" ? "bg-film text-paper" : "bg-show text-ink",
            )}
          >
            {t(media.mediaType)}
          </span>
          {media.year}
        </span>
      </span>
    </CommandItem>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const t = useTranslations("search");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const query = text.trim();
  const { data, error, isSearching, refetch } = useTitleSearch(query);
  const { trending, isPending: isTrendingPending } = useTrending();
  const hasTrending = isTrendingPending || trending.length > 0;
  const isSettled = query !== "" && !isSearching;
  const hasFailed = isSettled && error !== null;
  /** Then the page with all the results is empty too. While searching it can still be opened, without waiting. */
  const hasNothing = isSettled && error === null && data?.items.length === 0;
  const hasOptions = query ? !hasNothing : hasTrending;

  const openPage = (href: string) => {
    onClose();
    router.push(href);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const key = SIDEWAYS_KEYS[event.key];
    // In a field with text they move the cursor.
    if (!key || text) return;
    event.preventDefault();
    event.currentTarget.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  };

  const retry = () => {
    void refetch();
    // The button disappears during the new attempt and would take the focus with it.
    inputRef.current?.focus();
  };

  const status = () => {
    if (!query) return t("hint");
    if (isSearching) return t("loading");
    if (error) return errorMessage(error);
    // The total also counts the people found, who are not among the titles.
    return data?.items.length ? t("count", { count: data.totalItems }) : t("emptyTitle", { query });
  };

  return (
    <>
      {/* The vim keys would take Ctrl K, which here opens the search. */}
      <Command label={t("label")} shouldFilter={false} vimBindings={false} onKeyDown={onKeyDown}>
        <CommandInput
          ref={inputRef}
          value={text}
          onValueChange={setText}
          maxLength={MAX_QUERY_LENGTH}
          placeholder={t("placeholder")}
          enterKeyHint="search"
          className="pr-11"
        />
        {/* Lower on phones, where the keyboard covers the bottom of the screen, and on screens with little height. */}
        <CommandList
          label={t("title")}
          className={cn("max-h-[min(26rem,90svh-9rem)] max-sm:max-h-[40svh]", !hasOptions && "hidden")}
        >
          {query && !hasNothing ? (
            <>
              <CommandItem value="all" onSelect={() => openPage(searchHref(query))}>
                <SearchIcon aria-hidden="true" />
                <span className="min-w-0 font-semibold break-words">{t("seeAll", { query })}</span>
              </CommandItem>
              {data?.items
                .slice(0, MAX_RESULTS)
                .map((media) => (
                  <ResultItem
                    key={`${media.mediaType}-${media.tmdbId}`}
                    media={media}
                    onSelect={() => openPage(mediaHref(media))}
                  />
                ))}
            </>
          ) : null}
          {!query && hasTrending ? (
            <TrendingOptions
              titles={trending}
              isPending={isTrendingPending}
              onSelect={(media) => openPage(mediaHref(media))}
            />
          ) : null}
        </CommandList>
      </Command>
      {/* Buttons stay outside Command, which would take their Enter key. */}
      <div className={cn("flex min-h-14 items-center justify-between gap-4 px-5 py-1.5", hasOptions && "border-t-2")}>
        <p role="status" className="min-w-0 break-words text-muted-foreground">
          {status()}
        </p>
        {hasFailed ? (
          <Button variant="outline" size="icon-sm" className="w-auto px-4" onClick={retry}>
            {tCommon("retry")}
          </Button>
        ) : null}
      </div>
      <DialogClose
        aria-label={tCommon("close")}
        className="absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-md hover:bg-foreground hover:text-background"
      >
        <XIcon aria-hidden="true" className="size-5" />
      </DialogClose>
    </>
  );
}

function isTyping(target: HTMLElement | null) {
  return target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "");
}

/** Opens with "/", with ⌘K or Ctrl K and with its button, which is not shown where the bar at the bottom leads to the search. */
function OpenableSearch() {
  const t = useTranslations("search");
  const hint = useShortcutHint();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const open = useCallback(() => {
    // Safari does not focus a button when it is clicked.
    const focused = document.activeElement;
    openerRef.current = focused instanceof HTMLElement && focused !== document.body ? focused : buttonRef.current;
    setIsOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const isSlash = event.key === "/" && !hasModifier && !isTyping(target);
      // The modifiers come first: the events that browsers send when they fill in a form have no key.
      const isCommandK =
        (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k";
      if (!isSlash && !isCommandK) return;
      event.preventDefault();
      // Another dialog hides the bar from assistive technologies; behind a full screen this one would open unseen.
      const isCovered = buttonRef.current?.closest("[aria-hidden=true]") || document.fullscreenElement;
      if (isCovered || target?.closest("[role=menu]")) return;
      open();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-keyshortcuts="/ Meta+K Control+K"
        onClick={open}
        className={cn(
          barBlock,
          "hidden w-12 items-center justify-center gap-2.5 text-muted-foreground hover:text-foreground no-bottom-bar:flex lg:w-auto lg:px-4",
        )}
      >
        <SearchIcon aria-hidden="true" className="size-5" />
        <span className="sr-only lg:not-sr-only">{t("open")}</span>
        <kbd
          aria-hidden="true"
          className="hidden min-w-13 rounded-sm border px-1.5 text-center font-sans text-sm empty:invisible lg:inline-block"
        >
          {hint}
        </kbd>
      </button>
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
        }}
        className="top-2 max-w-[calc(100%-1rem)] translate-y-0 gap-0 overflow-hidden p-0 sm:top-[10svh] sm:max-w-2xl sm:p-0"
      >
        <DialogTitle className="sr-only">{t("title")}</DialogTitle>
        <SearchPanel onClose={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** The dialog of the search. The login page has none, not even for the keyboard. */
export function SearchDialog() {
  return useIsAuthPage() ? null : <OpenableSearch />;
}
