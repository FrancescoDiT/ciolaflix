import { describe, expect, it } from "vitest";
import { fitTitle, pageTitleStretch, TITLE_FONT_SHARE } from "./fit-title";

const lines = (title: string) => fitTitle(title).lines.map(({ text }) => text);

describe("titles that fill their column", () => {
  it("a short title stays on one line, with wide letters", () => {
    const { lines, scale } = fitTitle("Up");
    expect(lines).toEqual([{ text: "Up", stretch: 150 }]);
    expect(scale).toBe(1);
  });

  it("the longer the line, the narrower its letters", () => {
    const stretch = (title: string) => fitTitle(title).lines[0]!.stretch;
    expect(stretch("Nebbia")).toBeGreaterThan(stretch("Inception"));
    expect(stretch("Inception")).toBeGreaterThan(62);
  });

  it("a long title breaks where the lines are most even", () => {
    expect(lines("Il condominio sommerso")).toEqual(["Il condominio", "sommerso"]);
  });

  it("a dash between two lines is given apart, not to be drawn", () => {
    expect(fitTitle("Il Signore degli Anelli - La Compagnia dell'Anello").lines).toMatchObject([
      { text: "Il Signore degli Anelli", dash: "-" }, { text: "La Compagnia" }, { text: "dell'Anello" },
    ]);
  });

  it("the parts of a title stay whole, unless the letters would get much smaller", () => {
    expect(lines("Mission: Impossible - Dead Reckoning - Parte uno")).toEqual(["Mission: Impossible", "Dead Reckoning", "Parte uno"]);
    expect(lines("Star Wars: Episodio V - L'Impero colpisce ancora")[0]).toBe("Star Wars: Episodio V");
  });

  it("no line has letters much wider than another", () => {
    for (const title of ["Il condominio sommerso", "X-Men - Giorni di un futuro passato", "Call My Agent - Italia"]) {
      const stretches = fitTitle(title).lines.map(({ stretch }) => stretch);
      expect(Math.max(...stretches) / Math.min(...stretches)).toBeLessThan(1.65);
    }
  });

  it("a very long title gets smaller, on five lines at most, and stays easy to read", () => {
    const title =
      "Borat Subsequent Movie Film: Delivery of Prodigious Bribe to American Regime for Make Benefit Once Glorious Nation of Kazakhstan";
    expect(lines(title)).toHaveLength(5);
    expect(lines(title).join(" ")).toBe(title);
    expect(fitTitle(title).scale).toBeGreaterThanOrEqual(0.49);
  });

  it("the shape that allows the largest text wins", () => {
    // On three lines it would be at most 0.75.
    expect(lines("Kingdom of the Planet of the Apes")).toHaveLength(2);
    expect(fitTitle("Kingdom of the Planet of the Apes").scale).toBeGreaterThan(0.75);
  });

  it("a single very long word gets smaller, down to a size that is easy to read", () => {
    expect(fitTitle("Supercalifragilisticexpialidocious").lines).toHaveLength(1);
    expect(fitTitle("Supercalifragilisticexpialidocious").scale).toBeLessThan(0.5);
    expect(fitTitle("a".repeat(100)).scale).toBe(0.4);
  });

  it("the page chooses where a title without spaces breaks, at a size that leaves room for all of it", () => {
    expect(fitTitle("君の名は。")).toEqual({ scale: 1, lines: [{ text: "君の名は。", stretch: 100 }] });
    // Five characters as wide as they are tall fit on a line at this size.
    expect(fitTitle("千と千尋の神隠し").scale).toBe(1);
    expect(fitTitle("転生したらスライムだった件").scale).toBe(0.75);
  });

  // Characters as wide as they are tall that fit on a line.
  const room = (title: string) => Math.floor(1 / (TITLE_FONT_SHARE * fitTitle(title).scale));

  it.each([
    ["ウルトラマンX", 6],
    ["キミとフィットボクシング", 9],
    ["「君の名は。」 オーケストラコンサート", 11],
    ["インターナショナルスクール", 13],
  ])("in '%s' the longest word in katakana fits on a line", (title, letters) => {
    expect(room(title)).toBeGreaterThanOrEqual(letters);
  });

  it("a word in Latin letters fits on a line of a Japanese title", () => {
    // On three lines of seven characters its last letters would be alone.
    expect(fitTitle("MILESixTONES 花火").scale).toBe(0.6);
  });

  it("words that stay whole can take one more line than their characters", () => {
    // Ten characters, five on a line, but the name does not fit after the first three.
    expect(fitTitle("福の神サザエさん一家").scale).toBe(0.75);
    expect(fitTitle("名探偵コナン 黒鉄の魚影（サブマリン）").scale).toBe(0.75);
  });

  it("letters that the title font does not have are measured without stretching them", () => {
    // Nine letters that would fit if they could get narrower.
    expect(fitTitle("Прослушка").scale).toBeLessThan(1);
    expect(fitTitle("Shōgun").lines[0]!.stretch).toBeLessThan(150);
  });

  it.each([
    ["Eşref Tek", "Esref Tek"],
    ["Ağır Şkaf", "Agır Skaf"],
    ["Zalim İstanbul", "Zalim Istanbul"],
    ["Najvyšší čas", "Najvyssi cas"],
    ["Příběh", "Pribeh"],
    ["Żegnaj Gdańsk", "Zegnaj Gdansk"],
    ["Őrült tűz", "Orult tuz"],
    ["Țara și ploaia", "Tara si ploaia"],
    ["Người tình", "Nguoi tinh"],
  ])("'%s' is as wide as '%s'", (title, plain) => {
    const stretches = (text: string) => fitTitle(text).lines.map(({ stretch }) => stretch);
    expect(stretches(title)).toEqual(stretches(plain));
  });

  it("a caron beside its letter takes room", () => {
    expect(fitTitle("Teď hned").lines[0]!.stretch).toBeLessThan(fitTitle("Ted hned").lines[0]!.stretch);
  });

  // The largest size at which the system fonts leave these words whole.
  it.each([
    ["தமிழ்ராக்கர்ஸ்", 0.95],
    ["ప్రేమతరంగాలు", 0.94],
    ["കഥാപുരുഷൻ", 0.99],
    ["ರಾಜಸೂಯಯಾಗ", 0.72],
    ["მელოდიები", 0.96],
    ["Հայաստան", 0.94],
  ])("'%s' fits on a line, with the wide letters of its script", (word, scale) => {
    expect(fitTitle(word).scale).toBeLessThanOrEqual(scale);
  });

  it.each(["", "?", "π", "🤍", "100"])("%j gives valid values", (title) => {
    const { scale, lines } = fitTitle(title);
    expect(scale).toBe(1);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.stretch).toBeGreaterThanOrEqual(62);
    expect(lines[0]!.stretch).toBeLessThanOrEqual(150);
  });
});

it("the titles of pages change letter width only a little", () => {
  expect(pageTitleStretch("Film")).toBe(125);
  expect(pageTitleStretch("Documentario")).toBeLessThan(125);
  expect(pageTitleStretch("Documentario")).toBeGreaterThanOrEqual(90);
  // It takes two lines however narrow the letters are.
  expect(pageTitleStretch("Hai cercato “cavaliere oscuro”")).toBe(100);
});
