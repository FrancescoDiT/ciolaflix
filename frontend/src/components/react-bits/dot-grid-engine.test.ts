import { beforeEach, expect, it, vi } from "vitest";
import { startDotGrid } from "./dot-grid-engine";

const drawArraysInstanced = vi.fn();
const bufferData = vi.fn<(target: number, data: Float32Array) => void>();
let nextFrame: FrameRequestCallback | null;
let time: number;

/** The browser measures and shows the grid at once; frames come when `play` asks for them. */
beforeEach(() => {
  nextFrame = null;
  time = 0;
  drawArraysInstanced.mockClear();
  bufferData.mockClear();
  const context = new Proxy({ drawArraysInstanced, bufferData, getExtension: () => null }, { get: (target, name) => Reflect.get(target, name) ?? (() => ({})) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((type: string) => (type === "webgl2" ? context : null)) as never);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, 200));
  vi.spyOn(performance, "now").mockImplementation(() => time);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    nextFrame = null;
  });
  const observer = (entry: object) =>
    class {
      constructor(private notify: (entries: object[]) => void) {}
      observe() {
        this.notify([entry]);
      }
      disconnect() {}
    };
  vi.stubGlobal("ResizeObserver", observer({}));
  vi.stubGlobal("IntersectionObserver", observer({ isIntersecting: true }));
  return () => vi.restoreAllMocks();
});

/** Frames until the grid asks for no more of them. */
function play(every: number) {
  let frames = 0;
  while (nextFrame && frames < 1000) {
    const callback = nextFrame;
    nextFrame = null;
    time += every;
    callback(time);
    frames += 1;
  }
  return frames;
}

function start(...content: Element[]) {
  const field = document.body.appendChild(document.createElement("div"));
  field.append(...content);
  const stop = startDotGrid(field, field.appendChild(document.createElement("canvas")));
  return () => {
    stop?.();
    field.remove();
  };
}

const press = () => window.dispatchEvent(new MouseEvent("pointerdown", { clientX: 150, clientY: 100 }));

it("draws until everything is still, and again after a press", () => {
  const stop = start();
  expect(play(16)).toBeGreaterThan(60);
  press();
  expect(play(16)).toBeGreaterThan(30);
  stop();
  press();
  expect(nextFrame).toBeNull();
});

it("where every frame is slow it stays still, so that it does not hold up the page", () => {
  const stop = start();
  expect(play(100)).toBeLessThan(6);
  const drawn = drawArraysInstanced.mock.calls.length;
  press();
  expect(play(100)).toBe(0);
  expect(drawArraysInstanced).toHaveBeenCalledTimes(drawn);
  stop();
});

it("a single long wait, as when the window was hidden, changes nothing", () => {
  const stop = start();
  nextFrame?.((time += 5000));
  expect(play(16)).toBeGreaterThan(60);
  stop();
});

it("text over the grid does not clear the dots beneath it: they show through its pane", () => {
  const text = document.createElement("p");
  text.dataset.dots = "clear";
  const stop = start(text);
  play(16);
  // Six numbers for each dot: the fifth is its radius.
  const radii = bufferData.mock.lastCall![1].filter((_, index) => index % 6 === 4);
  expect(radii.length).toBeGreaterThan(100);
  expect(radii.every((radius) => radius > 0)).toBe(true);
  stop();
});
