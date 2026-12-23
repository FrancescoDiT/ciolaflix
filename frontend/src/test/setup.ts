import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, vi } from "vitest";
import { navigation, resetNavigation } from "./navigation";

// A request that outlives its test must not reach the network: the next test would wait for the same answer.
globalThis.fetch = () => Promise.reject(new TypeError("There is no network in the tests"));

vi.mock("server-only", () => ({}));

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => navigation.router,
  usePathname: () => navigation.pathname,
  useSearchParams: () => navigation.searchParams,
  useParams: () => ({ locale: navigation.pathname.split("/")[1] }),
}));

if (typeof window !== "undefined") {
  // Browser functions that jsdom lacks.
  window.matchMedia = (query) =>
    Object.assign(new EventTarget(), {
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
    });
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};

  beforeEach(() => {
    resetNavigation();
    localStorage.clear();
    sessionStorage.clear();
    for (const entry of document.cookie.split("; ")) document.cookie = `${entry.split("=")[0]}=; Max-Age=0; Path=/`;
  });
}

afterEach(() => {
  cleanup();
  // Sonner shows the old messages again to whoever mounts it next.
  toast.dismiss();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
