import { useQueryClient } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import { LibraryButton } from "@/components/media/library-buttons";
import { GenreRow } from "@/features/catalog/genre-row";
import { useSavedList } from "@/features/library/use-library";
import type { AppLocale } from "@/lib/api/types";
import { mockApi } from "@/test/api";
import { goOffline } from "@/test/offline";
import { messages, renderApp } from "@/test/render";
import { Providers } from "./providers";

const NO_CONNECTION = "Connessione non riuscita. Controlla la rete e riprova.";

function Remembered() {
  return useQueryClient().getQueryData<string>(["note"]) ?? "nothing";
}

function Note({ text }: { text: string }) {
  const queryClient = useQueryClient();
  return <button onClick={() => queryClient.setQueryData(["note"], text)}>Remember</button>;
}

/** With a key, as the layout of a language: another one is another page. */
const page = (locale: AppLocale) => (
  <NextIntlClientProvider key={locale} locale={locale} messages={messages[locale]} timeZone="Europe/Rome">
    <Providers>
      <Note text="kept" />
      <p>
        <Remembered />
      </p>
    </Providers>
  </NextIntlClientProvider>
);

it("the data in memory outlives a change of language, not the page", () => {
  const { rerender, unmount } = render(page("it"));
  expect(screen.getByText("nothing")).toBeInTheDocument();
  screen.getByRole("button", { name: "Remember" }).click();
  rerender(page("en"));
  expect(screen.getByText("kept")).toBeInTheDocument();
  rerender(page("it"));
  expect(screen.getByText("kept")).toBeInTheDocument();
  unmount();
  render(page("it"));
  expect(screen.getByText("nothing")).toBeInTheDocument();
});

it.each([
  ["favorites", "Aggiungi Matrix ai preferiti"],
  ["watchlist", "Aggiungi Matrix alla lista da vedere"],
] as const)("offline a title does not stay in %s, and the message says why", async (list, name) => {
  const server = mockApi({ signedIn: true });
  const { user } = renderApp(<LibraryButton list={list} media={{ mediaType: "movie", tmdbId: 603, title: "Matrix" }} />);
  await waitFor(() => expect(server.sentTo("GET", "/me/library/status")).toHaveLength(1));
  const goOnline = goOffline();
  await user.click(screen.getByRole("button", { name }));
  expect(await screen.findByText(NO_CONNECTION)).toBeInTheDocument();
  expect(screen.getByRole("button", { name })).toHaveAttribute("data-saved", "false");
  // Nor is it sent later, when nobody expects it any more.
  goOnline();
  await waitFor(() => expect(screen.getByRole("button", { name })).toHaveAttribute("data-saved", "false"));
  expect(server.sent.filter(({ method }) => method === "PUT")).toEqual([]);
});

function Favorites({ page }: { page: number }) {
  return <p>{useSavedList("favorites", page).fetchStatus + useSavedList("favorites", page).status}</p>;
}

it("offline a list fails at once, and arrives by itself with the connection", async () => {
  mockApi({ signedIn: true });
  const { rerender } = renderApp(<Favorites page={1} />);
  await screen.findByText("idlesuccess");
  const goOnline = goOffline();
  rerender(<Favorites page={2} />);
  expect(await screen.findByText("idleerror")).toBeInTheDocument();
  goOnline();
  expect(await screen.findByText("idlesuccess")).toBeInTheDocument();
});

it("offline the rows of genres wait in their place, because nobody has asked for them", async () => {
  mockApi({ signedIn: true });
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly notify: (entries: { isIntersecting: boolean }[]) => void) {}
      observe = () => this.notify([{ isIntersecting: true }]);
      disconnect = () => {};
    },
  );
  const { rerender } = renderApp(<p>Home</p>);
  const goOnline = goOffline();
  rerender(<GenreRow genre={{ id: 28, name: "Azione" }} mediaType="movie" href="/movies/genre/28" />);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryAllByRole("article")).toEqual([]);
  goOnline();
  expect(await screen.findAllByRole("article")).not.toEqual([]);
});
