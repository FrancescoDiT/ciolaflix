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

/** Esegue i componenti asincroni contenuti in un elemento, come farebbe il server. */
async function runServerComponents(node: ReactNode): Promise<void> {
  if (Array.isArray(node)) return void (await Promise.all(node.map(runServerComponents)));
  if (!isValidElement(node)) return;
  const { type, props } = node as ReactElement<{ children?: ReactNode }>;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") {
    await runServerComponents(await (type as (props: object) => Promise<ReactNode>)(props));
  }
  await runServerComponents(props.children);
}

it("la home fa al massimo tre richieste diverse al catalogo", async () => {
  await runServerComponents(await HomePage());
  expect(catalogRequests().size).toBe(3);
});

it("una sezione in errore non coinvolge le altre", async () => {
  server.override(
    http.get("*/api/v1/catalog/trending", ({ request }) =>
      new URL(request.url).searchParams.get("mediaType") === "tv" ? problem("UPSTREAM_UNAVAILABLE") : undefined,
    ),
  );
  renderApp(
    <>
      {await MediaRowSection({ title: "Film", load: () => getTrending("it", "movie") })}
      {await MediaRowSection({ title: "Serie", load: () => getTrending("it", "tv") })}
    </>,
  );
  expect(screen.getByRole("region", { name: "Film" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Questa sezione non si è caricata");
  expect(screen.getByRole("button", { name: "Riprova" })).toBeInTheDocument();
});

it("un difetto del codice non viene nascosto come errore di sezione", async () => {
  await expect(MediaRowSection({ title: "Film", load: () => Promise.reject(new TypeError("difetto")) })).rejects.toThrow("difetto");
});

it("una ricerca senza risultati lo dice", async () => {
  renderApp(
    await MediaGridSection({
      load: () => searchCatalog("it", "zzz"),
      hrefFor: (page) => `/search?q=zzz&page=${page}`,
      empty: <p>Nessun risultato</p>,
    }),
  );
  expect(screen.getByText("Nessun risultato")).toBeInTheDocument();
});

it("oltre l'ultima pagina offre il ritorno alla prima", async () => {
  renderApp(
    await MediaGridSection({ load: () => getTrending("it", "movie", 400), hrefFor: (page) => `/movies?page=${page}` }),
  );
  expect(screen.getByText("Nessun titolo in questa pagina")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Vai alla prima pagina" })).toHaveAttribute("href", "/it/movies?page=1");
});

it.each(["99999", "abc"])("il genere sconosciuto %s mostra un messaggio e i generi validi", async (genre) => {
  renderApp(await CatalogPage({ mediaType: "movie", searchParams: { genre } }));
  expect(screen.getByText("Genere non trovato")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Azione" })).toBeInTheDocument();
  expect([...catalogRequests()].filter((path) => path.startsWith("/catalog/discover"))).toEqual([]);
});

it("le chiamate del server al catalogo non portano cookie", async () => {
  document.cookie = "XSRF-TOKEN=segreto; Path=/";
  await getTrending("it");
  expect(server.sent[0]?.headers.has("Cookie")).toBe(false);
});
