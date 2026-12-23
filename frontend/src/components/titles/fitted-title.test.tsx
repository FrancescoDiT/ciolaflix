import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FittedTitle } from "./fitted-title";

const heading = () => screen.getByRole("heading");

it.each([
  ["Stranger Things", "1.08"],
  ["Pagina non trovata", "1.08"],
  ["Il cavaliere oscuro", "0.92"],
  // Only the letters of the last line go down: there is nothing below them.
  ["Breaking", "0.92"],
  // A mark below a letter counts too, in any language.
  ["Trochę inny świat", "1.08"],
  ["Muhteşem Yüzyıl", "1.08"],
  ["Αληθινή ζωή", "1.08"],
  ["Рерберг и Тарковский", "1.08"],
  ["გააზიარე სიყვარული", "1.08"],
  // Accents make the capitals of the second line taller, but not those of the first.
  ["Survivor Česko a Slovensko", "0.92"],
  ["4 EXTRAÑOS EN DC", "0.92"],
  ["Il bosco Šumava", "1.08"],
  ["Il ritorno di Élodie", "1.08"],
  ["Yeditepe İstanbul", "1.08"],
  ["Landung auf Ösel 1917", "1.08"],
  // The browser chooses where these break.
  ["名探偵コナン 黒鉄の魚影", "1.08"],
  ["最佳拍檔III之女皇密令", "1.08"],
  ["فيلم ثقافى", "1.3"],
  ["ฉลาดเกมส์โกง เดอะซีรีส์", "1.3"],
  ["तारक मेहता का उल्टा चश्मा", "1.3"],
  ["ప్రేమ కథ", "1.5"],
])("the lines of '%s' do not touch", (title, leading) => {
  render(<FittedTitle as="h1" title={title} />);
  expect(heading().style.getPropertyValue("--leading")).toBe(leading);
});

it("a page title with ordinary letters has the line height of the others, one with taller letters keeps its own", () => {
  const { rerender } = render(<FittedTitle as="h1" title="Pagina non trovata" isPageTitle />);
  expect(heading()).toHaveClass("sm:leading-none");
  rerender(<FittedTitle as="h1" title="फ़िल्म" isPageTitle />);
  expect(heading()).not.toHaveClass("sm:leading-none");
});

it("the direction of the text comes from the title, and the text stays at the left edge", () => {
  render(<FittedTitle as="h1" title="!فيلم ثقافى" />);
  expect(heading()).toHaveAttribute("dir", "auto");
  expect(heading()).toHaveClass("text-left");
});

it("a Japanese title says its language, and its words in katakana do not break", () => {
  const title = "名探偵コナン 黒鉄の魚影（サブマリン）";
  render(<FittedTitle as="h1" title={title} />);
  expect(heading()).toHaveAttribute("lang", "ja");
  expect(heading()).toHaveTextContent(title);
  expect(screen.getByText("コナン")).toHaveClass("whitespace-nowrap");
  expect(screen.getByText("サブマリン")).toHaveClass("whitespace-nowrap");
});

it.each(["Il cavaliere oscuro", "爱，死亡和机器人", "오징어 게임"])("the language of '%s' is not guessed", (title) => {
  render(<FittedTitle as="h1" title={title} />);
  expect(heading()).not.toHaveAttribute("lang");
});

it("the name of a title has the dashes that the end of a line hides", () => {
  render(<FittedTitle as="h1" title="Mission: Impossible - Dead Reckoning" />);
  expect(heading()).toHaveTextContent("Mission: Impossible - Dead Reckoning");
  expect(screen.getByText("-")).toHaveClass("sr-only");
});

it("where the title of a page is on one line, its dashes are drawn", () => {
  render(<FittedTitle as="h1" title="Film - Documentario" isPageTitle />);
  expect(heading()).toHaveTextContent("Film - Documentario");
  expect(screen.getByText("-")).toHaveClass("sm:not-sr-only");
});
