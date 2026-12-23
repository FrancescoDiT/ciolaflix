import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { renderApp } from "@/test/render";
import { WatchHeading } from "./watch-heading";

it.each([
  ["ウルトラマンX", "ja"],
  ["ישראל", null],
])("the title '%s' under the player has its own language and direction", (title, lang) => {
  renderApp(<WatchHeading media={{ mediaType: "tv", tmdbId: 1 }} title={title} />);
  const heading = screen.getByRole("heading", { name: title });
  expect(heading).toHaveAttribute("dir", "auto");
  expect(heading.getAttribute("lang")).toBe(lang);
  expect(heading).toHaveClass("text-left");
});

it.each([
  ["ฉลาดเกมส์โกง เดอะซีรีส์", "1.3"],
  ["Stranger Things", ""],
])("the lines of '%s' under the player do not touch", (title, lineHeight) => {
  renderApp(<WatchHeading media={{ mediaType: "tv", tmdbId: 1 }} title={title} />);
  expect(screen.getByRole("heading", { name: title }).style.lineHeight).toBe(lineHeight);
});
