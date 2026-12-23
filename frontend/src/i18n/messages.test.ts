import { expect, it } from "vitest";
import en from "../../messages/en.json";
import italian from "../../messages/it.json";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}

/** In ICU braces alternate: at even depth they open a placeholder, at odd depth a text. */
function placeholders(message: string): string[] {
  const names = new Set<string>();
  let depth = 0;
  for (const [index, char] of [...message].entries()) {
    if (char === "{") {
      if (depth % 2 === 0) names.add(/^\s*(\w+)/.exec([...message].slice(index + 1).join(""))?.[1] ?? "?");
      depth += 1;
    } else if (char === "}") depth -= 1;
  }
  return [...names].sort();
}

const it_ = new Map(flatten(italian));
const en_ = new Map(flatten(en));

it("the two languages have the same keys", () => {
  expect([...en_.keys()].sort()).toEqual([...it_.keys()].sort());
});

it("every text has the same placeholders in both languages", () => {
  const list = (texts: Map<string, string>) =>
    Object.fromEntries([...texts].map(([key, text]) => [key, placeholders(text)]));
  expect(list(en_)).toEqual(list(it_));
});

it("no text is empty", () => {
  expect([...it_, ...en_].filter(([, text]) => !text.trim())).toEqual([]);
});

it("recognises placeholders inside plurals", () => {
  expect(placeholders("{count, plural, one {Directed by {name}} other {# movies}} {x}")).toEqual(["count", "name", "x"]);
});
