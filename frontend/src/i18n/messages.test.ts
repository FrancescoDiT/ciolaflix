import { expect, it } from "vitest";
import en from "../../messages/en.json";
import italian from "../../messages/it.json";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}

/** In ICU le graffe si alternano: a profondità pari aprono un segnaposto, a profondità dispari un testo. */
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

it("le due lingue hanno le stesse chiavi", () => {
  expect([...en_.keys()].sort()).toEqual([...it_.keys()].sort());
});

it("ogni testo ha gli stessi segnaposto nelle due lingue", () => {
  const list = (texts: Map<string, string>) =>
    Object.fromEntries([...texts].map(([key, text]) => [key, placeholders(text)]));
  expect(list(en_)).toEqual(list(it_));
});

it("nessun testo è vuoto", () => {
  expect([...it_, ...en_].filter(([, text]) => !text.trim())).toEqual([]);
});

it("riconosce i segnaposto dentro i plurali", () => {
  expect(placeholders("{count, plural, one {Regia di {name}} other {# film}} {x}")).toEqual(["count", "name", "x"]);
});
