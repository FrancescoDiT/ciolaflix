import { screen } from "@testing-library/react";
import { http } from "msw/http";
import type { ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import HomePage from "@/app/[locale]/page";
import { getTrending, searchCatalog } from "@/lib/api/server";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { CatalogPage } from "./catalog-page";
import { MediaGridSection } from "./media-grid-section";
import { MediaRowSection } from "./media-row-section";

vi.mock("next-intl/server", async () => (await import("@/test/server-intl")).serverIntl);

let server: ReturnType<typeof mockApi>;
beforeEach(() => {
  server = mockApi();
});
const catalogRequests = () => new Set(server.sent.map(({ path }) => path).filter((path) => path.startsWith("/catalog")));

/** Runs the async components inside an element, as the server would. */
async function runServerComponents(node: ReactNode): Promise<void> {
  if (Array.isArray(node)) return void (await Promise.all(node.map(runServerComponents)));
  if (!isValidElement(node)) return;
  const { type, props } = node as ReactElement<{ children?: ReactNode }>;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") {
    await runServerComponents(await (type as (props: object) => Promise<ReactNode>)(props));
  }
  await runServerComponents(props.children);
}

it("the home page makes at most three different catalogue requests", async () => {
  await runServerComponents(await HomePage());
  expect(catalogRequests().size).toBe(3);
});

it("a failing section does not affect the others", async () => {
  server.override(
    http.get("*/api/v1/catalog/trending", ({ request }) =>
      new URL(request.url).searchParams.get("mediaType") === "tv" ? problem("UPSTREAM_UNAVAILABLE") : undefined,
    ),
  );
  renderApp(
    <>
      {await MediaRowSection({ title: "Movies", load: () => getTrending("it", "movie") })}
      {await MediaRowSection({ title: "TV shows", load: () => getTrending("it", "tv") })}
    </>,
  );
  expect(screen.getByRole("region", { name: "Movies" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Questa sezione non si è caricata");
  expect(screen.getByRole("button", { name: "Riprova" })).toBeInTheDocument();
});

it("a code defect is not hidden as a section error", async () => {
  await expect(MediaRowSection({ title: "Movies", load: () => Promise.reject(new TypeError("defect")) })).rejects.toThrow("defect");
});

it("a search with no results says so", async () => {
  renderApp(
    await MediaGridSection({
      load: () => searchCatalog("it", "zzz"),
      hrefFor: (page) => `/search?q=zzz&page=${page}`,
      empty: <p>Nessun risultato</p>,
    }),
  );
  expect(screen.getByText("Nessun risultato")).toBeInTheDocument();
});

it("past the last page it offers a way back to the first", async () => {
  renderApp(
    await MediaGridSection({ load: () => getTrending("it", "movie", 400), hrefFor: (page) => `/movies?page=${page}` }),
  );
  expect(screen.getByText("Nessun titolo in questa pagina")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Vai alla prima pagina" })).toHaveAttribute("href", "/it/movies?page=1");
});

it.each(["99999", "abc"])("the unknown genre %s shows a message and the valid genres", async (genre) => {
  renderApp(await CatalogPage({ mediaType: "movie", searchParams: { genre } }));
  expect(screen.getByText("Genere non trovato")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Azione" })).toBeInTheDocument();
  expect([...catalogRequests()].filter((path) => path.startsWith("/catalog/discover"))).toEqual([]);
});

it("server calls to the catalogue carry no cookies", async () => {
  document.cookie = "XSRF-TOKEN=secret; Path=/";
  await getTrending("it");
  expect(server.sent[0]?.headers.has("Cookie")).toBe(false);
});
