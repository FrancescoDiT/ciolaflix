import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { CountUp } from "./count-up";

beforeEach(() => void vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] }));

const shown = () => document.querySelector("[aria-hidden]")?.textContent;
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it("counts up to the value, which assistive technologies find from the start", () => {
  render(<p><CountUp value={40} format={(count) => `${count} titles`} /></p>);
  expect(shown()).toBe("0 titles");
  expect(screen.getByText("40 titles")).toBeInTheDocument();
  wait(200);
  expect(Number.parseInt(shown() ?? "")).toBeGreaterThan(0);
  expect(Number.parseInt(shown() ?? "")).toBeLessThan(40);
  wait(1000);
  expect(shown()).toBe("40 titles");
});

it("a new value starts from the old one", () => {
  const { rerender } = render(<CountUp value={40} />);
  wait(1200);
  rerender(<CountUp value={39} />);
  expect(shown()).toBe("40");
  wait(1200);
  expect(shown()).toBe("39");
});

it("with reduced motion the value is there at once", () => {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ matches: query.includes("reduce") }) as MediaQueryList);
  render(<CountUp value={40} />);
  expect(shown()).toBe("40");
  vi.restoreAllMocks();
});
