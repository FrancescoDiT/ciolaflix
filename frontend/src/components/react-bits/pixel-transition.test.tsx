import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TmdbImage } from "@/components/media/tmdb-image";
import { PixelTransition } from "./pixel-transition";

const fillRect = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ clearRect: () => {}, fillRect } as unknown as null);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(112);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(63);
});
afterEach(() => {
  vi.restoreAllMocks();
  fillRect.mockClear();
});

const show = () => {
  render(
    <PixelTransition>
      <TmdbImage path="/still.jpg" kind="still" sizes="112px" alt="Still" />
    </PixelTransition>,
  );
  return screen.getByAltText("Still");
};
const wait = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));

it("squares cover the box and then leave the image, only the first time it loads", async () => {
  const image = show();
  fireEvent.load(image);
  await wait(200);
  expect(image).not.toBeVisible();
  expect(fillRect).toHaveBeenCalled();
  await wait(800);
  expect(image).toBeVisible();
  fillRect.mockClear();
  fireEvent.load(image);
  await wait(200);
  expect(image).toBeVisible();
  expect(fillRect).not.toHaveBeenCalled();
});

it("with reduced motion the image is just there", async () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const image = show();
  fireEvent.load(image);
  await wait(200);
  expect(image).toBeVisible();
  expect(fillRect).not.toHaveBeenCalled();
});
