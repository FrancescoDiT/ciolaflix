import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { RubberSegment } from "./rubber-segment";

const NAMES = ["One", "Two", "Three"];
const WIDTH = 100;
const choose = vi.fn();

/** Three choices of 100 px in a row. */
beforeEach(() => {
  choose.mockClear();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const position = NAMES.indexOf(this.textContent ?? "");
    return position < 0 ? new DOMRect(0, 0, NAMES.length * WIDTH, 44) : new DOMRect(position * WIDTH, 0, WIDTH, 44);
  });
  return () => vi.restoreAllMocks();
});

function Example() {
  const [index, setIndex] = useState(0);
  const select = (next: number) => {
    choose(next);
    setIndex(next);
  };
  return (
    <RubberSegment labels={NAMES} index={index} onSelect={select}>
      <div>
        {NAMES.map((name, position) => (
          <button key={name} onClick={() => select(position)}>
            {name}
          </button>
        ))}
      </div>
    </RubberSegment>
  );
}

/** Holds the pointer down at the first position and moves it to the others, slowly enough not to throw the thumb. */
function hold(from: number, ...to: number[]) {
  const target = screen.getByRole("button", { name: "One" });
  const at = (x: number) => ({ clientX: x, button: 0, buttons: 1, isPrimary: true, bubbles: true });
  fireEvent.pointerDown(target, at(from));
  for (const x of to) fireEvent.pointerMove(target, at(x));
  return {
    release: () => fireEvent.pointerUp(target, { ...at(to.at(-1) ?? from), buttons: 0 }),
    cancel: () => fireEvent.pointerCancel(target, at(from)),
  };
}
/** Past the time over which the speed of the release is measured. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 120));

it("the thumb dragged onto another choice selects it", async () => {
  render(<Example />);
  const drag = hold(50, 100, 240);
  await pause();
  drag.release();
  expect(choose.mock.calls).toEqual([[2]]);
});

it("the click that ends a drag does not choose what is under the pointer", async () => {
  render(<Example />);
  const drag = hold(50, 100, 140);
  await pause();
  drag.release();
  fireEvent.click(screen.getByRole("button", { name: "Three" }));
  expect(choose.mock.calls).toEqual([[1]]);

  await pause();
  fireEvent.click(screen.getByRole("button", { name: "Three" }));
  expect(choose).toHaveBeenLastCalledWith(2);
});

it("past the end it stays on the last choice", async () => {
  render(<Example />);
  const drag = hold(50, 200, 900);
  await pause();
  drag.release();
  expect(choose.mock.calls).toEqual([[2]]);
});

it("a drag that returns to its place, one that is interrupted and one from outside the thumb choose nothing", async () => {
  render(<Example />);
  const returned = hold(50, 150, 55);
  await pause();
  returned.release();
  hold(50, 240).cancel();
  const outside = hold(150, 290);
  await pause();
  outside.release();
  expect(choose).not.toHaveBeenCalled();
});

it("goes back to its place if the button was released out of sight", () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const { container } = render(<Example />);
  const thumb = container.querySelector<HTMLElement>("[aria-hidden=true]")!;
  const atRest = thumb.style.clipPath;
  hold(50, 100, 240);
  expect(thumb.style.clipPath).not.toBe(atRest);
  fireEvent.pointerMove(screen.getByRole("button", { name: "One" }), { clientX: 240, buttons: 0, isPrimary: true });
  expect(thumb.style.clipPath).toBe(atRest);
  expect(choose).not.toHaveBeenCalled();
});

it("a press without moving is an ordinary click", () => {
  render(<Example />);
  hold(50, 52).release();
  fireEvent.click(screen.getByRole("button", { name: "Two" }));
  expect(choose.mock.calls).toEqual([[1]]);
});

it("the copies of the labels are not read twice", () => {
  render(<Example />);
  expect(screen.getAllByRole("button")).toHaveLength(3);
  expect(screen.getAllByText("Two").at(-1)?.parentElement).toHaveAttribute("aria-hidden", "true");
});
