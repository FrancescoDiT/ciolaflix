import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { useDragScroll } from "./use-drag-scroll";

function Row() {
  const ref = useRef<HTMLUListElement>(null);
  useDragScroll(ref);
  return (
    <ul ref={ref}>
      <li>
        <a href="#title">Matrix</a>
      </li>
    </ul>
  );
}

let row: HTMLElement;
let link: HTMLElement;
const capture = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  render(<Row />);
  row = screen.getByRole("list");
  link = screen.getByRole("link");
  // jsdom has no layout.
  Object.defineProperties(row, { scrollWidth: { value: 3000 }, clientWidth: { value: 500, configurable: true } });
  row.setPointerCapture = capture.mockClear();
});

const reduceMotion = () =>
  vi.spyOn(window, "matchMedia").mockImplementation((media) => Object.assign(new EventTarget(), { matches: true, media }) as MediaQueryList);

type PointerType = "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel";

function pointer(type: PointerType, x: number, time = 0, options: PointerEventInit = {}, target: Element = link) {
  const buttons = type === "pointerDown" || type === "pointerMove" ? 1 : 0;
  const event = createEvent[type](target, { pointerId: 1, pointerType: "mouse", button: 0, buttons, clientX: x, ...options });
  Object.defineProperty(event, "timeStamp", { value: time });
  fireEvent(target, event);
}

/** Moves to the left by 100 px in 100 ms: one pixel per millisecond. */
function throwRow(release: PointerType = "pointerUp", releaseTime = 100) {
  pointer("pointerDown", 400);
  for (let step = 0; step <= 10; step++) pointer("pointerMove", 400 - step * 10, step * 10);
  pointer(release, 300, releaseTime);
}

it("the row moves as much as the mouse that holds it, also outside the row", () => {
  row.scrollLeft = 200;
  pointer("pointerDown", 400);
  pointer("pointerMove", 280);
  expect(row.scrollLeft).toBe(320);
  expect(capture).toHaveBeenCalledWith(1);
  pointer("pointerMove", 450);
  expect(row.scrollLeft).toBe(150);
});

it("a movement of a few pixels is still a click", () => {
  pointer("pointerDown", 400);
  pointer("pointerMove", 396);
  pointer("pointerUp", 396);
  expect(row.scrollLeft).toBe(0);
  expect(capture).not.toHaveBeenCalled();
  expect(fireEvent.click(link)).toBe(true);
});

it("the click at the end of a drag opens nothing, the next one does", () => {
  const onClick = vi.fn();
  link.addEventListener("click", onClick);
  throwRow();
  expect(fireEvent.click(link)).toBe(false);
  expect(onClick).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(fireEvent.click(link)).toBe(true);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it.each([
  ["touch, which scrolls natively", { pointerType: "touch" }],
  ["the right button", { button: 2, buttons: 2 }],
  ["the middle button", { button: 1, buttons: 4 }],
])("ignores %s", (_name, options) => {
  pointer("pointerDown", 400, 0, options);
  pointer("pointerMove", 200, 10, options);
  expect(row.scrollLeft).toBe(0);
  expect(capture).not.toHaveBeenCalled();
});

it("follows a mouse that leaves the row with its first movement", () => {
  pointer("pointerDown", 400);
  pointer("pointerMove", 300, 10, {}, document.body);
  expect(row.scrollLeft).toBe(100);
  expect(capture).toHaveBeenCalledWith(1);
});

it.each([
  ["outside the row", () => pointer("pointerUp", 400, 10, {}, document.body)],
  ["where the page could not see it", () => pointer("pointerMove", 200, 10, { buttons: 0 })],
])("a press that ended %s does not come back to life", (_name, release) => {
  pointer("pointerDown", 400);
  release();
  pointer("pointerMove", 100, 20);
  expect(row.scrollLeft).toBe(0);
});

it("starts from where the row is when the drag begins, also if it was still scrolling at the press", () => {
  pointer("pointerDown", 400);
  row.scrollLeft = 60;
  pointer("pointerMove", 390, 10);
  expect(row.scrollLeft).toBe(70);
});

it("a row that fits is not dragged, and a shaky click still opens the title", () => {
  Object.defineProperty(row, "clientWidth", { value: 3000 });
  pointer("pointerDown", 400);
  pointer("pointerMove", 380, 10);
  pointer("pointerUp", 380, 20);
  expect(row).not.toHaveAttribute("data-dragging");
  expect(capture).not.toHaveBeenCalled();
  expect(fireEvent.click(link)).toBe(true);
});

it("a throw can be a single movement", () => {
  pointer("pointerDown", 400);
  pointer("pointerMove", 360, 20);
  pointer("pointerUp", 360, 25);
  vi.advanceTimersByTime(200);
  expect(row.scrollLeft).toBeGreaterThan(200);
});

it("links and images do not start their own drag", () => {
  expect(fireEvent.dragStart(link)).toBe(false);
});

it("after the release the row slows down by itself and stops", () => {
  throwRow();
  expect(row.scrollLeft).toBe(100);
  vi.advanceTimersByTime(325);
  const halfway = row.scrollLeft;
  expect(halfway).toBeGreaterThan(280);
  expect(halfway).toBeLessThan(320);
  vi.advanceTimersByTime(3000);
  const end = row.scrollLeft;
  expect(end).toBeGreaterThan(400);
  expect(end).toBeLessThanOrEqual(425);
  vi.advanceTimersByTime(1000);
  expect(row.scrollLeft).toBe(end);
});

it.each([
  ["the mouse was still", () => throwRow("pointerUp", 200)],
  ["the system interrupts the drag", () => throwRow("pointerCancel")],
  [
    "the user prefers less motion",
    () => {
      reduceMotion();
      throwRow();
    },
  ],
])("the row stays where it is if %s", (_name, act) => {
  act();
  vi.advanceTimersByTime(1000);
  expect(row.scrollLeft).toBe(100);
});

it.each([
  ["a new press", () => pointer("pointerDown", 300)],
  ["a touch", () => pointer("pointerDown", 300, 0, { pointerType: "touch" })],
  ["the wheel", () => fireEvent.wheel(link)],
  ["the keyboard", () => fireEvent.keyDown(link)],
  ["the focus that enters the row", () => fireEvent.focusIn(link)],
])("%s stops the slowdown", (_name, act) => {
  throwRow();
  vi.advanceTimersByTime(100);
  act();
  const position = row.scrollLeft;
  expect(position).toBeGreaterThan(100);
  vi.advanceTimersByTime(1000);
  expect(row.scrollLeft).toBe(position);
});

it("writes the speed of the row for the plates, and removes it when the row is still", () => {
  const speed = () => Number(row.style.getPropertyValue("--speed"));
  for (let step = 0; step < 20; step++) {
    row.scrollLeft += 100;
    fireEvent.scroll(row);
    vi.advanceTimersByTime(16);
  }
  expect(speed()).toBeGreaterThan(0.9);
  expect(speed()).toBeLessThanOrEqual(1);
  expect(row).toHaveAttribute("data-moving");
  row.scrollLeft -= 900;
  vi.advanceTimersByTime(16);
  expect(speed()).toBeLessThan(0.7);
  vi.advanceTimersByTime(2000);
  expect(row.style.getPropertyValue("--speed")).toBe("");
  expect(row).not.toHaveAttribute("data-moving");
});

it("the plates stay still if the user prefers less motion", () => {
  reduceMotion();
  row.scrollLeft = 300;
  fireEvent.scroll(row);
  vi.advanceTimersByTime(50);
  expect(row.style.getPropertyValue("--speed")).toBe("");
});
