import { onlineManager } from "@tanstack/react-query";
import { act } from "@testing-library/react";
import { onTestFinished, vi } from "vitest";

/** The browser loses the connection: it says so and refuses every request. Returns the way back, with the same server. */
export function goOffline() {
  const online = globalThis.fetch;
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  act(() => window.dispatchEvent(new Event("offline")));
  // The page of the test is gone by then, and nobody would hear the event.
  onTestFinished(() => onlineManager.setOnline(true));
  return () => {
    vi.stubGlobal("fetch", online);
    act(() => window.dispatchEvent(new Event("online")));
  };
}
