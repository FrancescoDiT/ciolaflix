import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { DotGrid } from "./dot-grid";
import { startDotGrid } from "./dot-grid-engine";

const stop = vi.fn();
vi.mock("./dot-grid-engine", () => ({ startDotGrid: vi.fn(() => stop) }));

beforeEach(() => {
  stop.mockClear();
  vi.mocked(startDotGrid).mockClear();
});

it("without WebGL the field stays flat", () => {
  const { container } = render(<DotGrid />);
  expect(container.querySelector("canvas")).toBeNull();
});

it("draws only once the page is idle, and stops when it leaves", async () => {
  vi.stubGlobal("WebGL2RenderingContext", class {});
  const { container, unmount } = render(<DotGrid figure="heart" />);
  expect(startDotGrid).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(startDotGrid).toHaveBeenCalledWith(container, container.querySelector("canvas"), "heart"));
  unmount();
  expect(stop).toHaveBeenCalledOnce();
});

it("does not start for a page already left", async () => {
  vi.stubGlobal("WebGL2RenderingContext", class {});
  render(<DotGrid />).unmount();
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(startDotGrid).not.toHaveBeenCalled();
});
