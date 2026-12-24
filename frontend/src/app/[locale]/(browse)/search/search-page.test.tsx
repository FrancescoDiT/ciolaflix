import { screen, waitFor } from "@testing-library/react";
import { http } from "msw/http";
import { beforeEach, expect, it, vi } from "vitest";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { navigation } from "@/test/navigation";
import { onServer } from "@/test/on-server";
import { renderApp } from "@/test/render";
import SearchPage from "./page";

vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("next-intl/server", async () => (await import("@/test/server-intl")).serverIntl);

let server: ReturnType<typeof mockApi>;
beforeEach(() => {
  server = mockApi({ signedIn: true });
});

const open = async (search: Record<string, string> = {}) =>
  renderApp(await onServer(await SearchPage({ params: Promise.resolve({ locale: "it" }), searchParams: Promise.resolve(search) })));

const heading = (level: number) => screen.getByRole("heading", { level });

it("before a search it suggests the trending titles", async () => {
  await open();
  expect(heading(1)).toHaveTextContent("Cerca");
  expect(screen.getByRole("region", { name: "Di tendenza questa settimana" })).toBeInTheDocument();
});

it("without the trending titles it says what to do", async () => {
  server.override(http.get("*/api/v1/catalog/trending", () => problem("UPSTREAM_UNAVAILABLE")));
  await open();
  expect(heading(2)).toHaveTextContent("Che cosa vuoi guardare?");
});

it("shows the titles found, with a single request", async () => {
  await open({ q: "matrix" });
  expect(heading(1)).toHaveTextContent("Hai cercato “matrix”");
  expect(screen.getByText("1 titolo trovato")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Matrix" })).toBeInTheDocument();
  expect(server.sentTo("GET", "/catalog/search")).toHaveLength(1);
});

it("the title of a search takes two lines at most, and is whole for those who hear it", async () => {
  const query = "il signore degli anelli la compagnia dell'anello";
  await open({ q: query });
  expect(heading(1)).toHaveClass("line-clamp-2");
  expect(heading(1)).toHaveTextContent(`Hai cercato “${query}”`);
});

it("a search that finds nothing says so, and suggests the trending titles", async () => {
  await open({ q: "zzz" });
  expect(heading(1)).toHaveTextContent("Hai cercato “zzz”");
  expect(screen.getByRole("heading", { name: "Nessun titolo trovato" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Di tendenza questa settimana" })).toBeInTheDocument();
});

it("a failed search says that the catalogue is not answering, and can be tried again", async () => {
  const { user } = await open({ q: "error502" });
  expect(screen.getByRole("alert")).toHaveTextContent("Il catalogo non risponde");
  await user.click(screen.getByRole("button", { name: "Riprova" }));
  await waitFor(() => expect(navigation.router.refresh).toHaveBeenCalledOnce());
});
