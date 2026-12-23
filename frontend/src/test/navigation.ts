import { vi } from "vitest";

/** Stato della navigazione nei test, al posto del router di Next.js. */
export const navigation = {
  pathname: "/it",
  searchParams: new URLSearchParams(),
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn() },
};

export function goTo(url: string) {
  const { pathname, searchParams } = new URL(url, "http://localhost:3000");
  navigation.pathname = pathname;
  navigation.searchParams = searchParams;
}

export function resetNavigation() {
  goTo("/it");
  Object.values(navigation.router).forEach((mock) => mock.mockReset());
}
