import { act, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, vi } from "vitest";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { GenreRow } from "./genre-row";

let server: ReturnType<typeof mockApi>;
let comeClose: () => void;
let user: ReturnType<typeof renderApp>["user"];

beforeEach(() => {
  server = mockApi({ signedIn: true });
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        comeClose = () => callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      observe() {}
      disconnect() {}
    },
  );
  ({ user } = renderApp(<GenreRow genre={{ id: 878, name: "Fantascienza" }} mediaType="movie" href="/movies?genre=878" />));
});

it("a genre asks for its titles only when it gets close to the screen", async () => {
  expect(screen.getByRole("link", { name: "Vedi tutti: Fantascienza" })).toHaveAttribute("href", "/it/movies?genre=878");
  expect(server.sentTo("GET", "/catalog/discover")).toHaveLength(0);
  act(() => comeClose());
  expect(await screen.findByRole("link", { name: /Interstellar/ })).toBeInTheDocument();
  expect(server.sentTo("GET", "/catalog/discover")).toHaveLength(1);
});

it("a genre that does not load says which one it is and can be asked again", async () => {
  server.override(http.get("*/api/v1/catalog/discover", () => problem("NOT_FOUND"), { once: true }));
  act(() => comeClose());
  expect(await screen.findByRole("alert")).toHaveTextContent("Fantascienza: questa sezione non si è caricata");
  await user.click(screen.getByRole("button", { name: "Riprova" }));
  const link = await screen.findByRole("link", { name: /Interstellar/ });
  // The button is gone: the keyboard goes on from the row.
  expect(document.activeElement).toContainElement(link);
  expect(document.activeElement).not.toBe(document.body);
});

it("a genre without titles is not shown", async () => {
  server.override(http.get("*/api/v1/catalog/discover", () => HttpResponse.json({ items: [], page: 1, totalPages: 0, totalItems: 0 })));
  act(() => comeClose());
  await waitFor(() => expect(screen.queryByRole("region", { name: "Fantascienza" })).not.toBeInTheDocument());
});
