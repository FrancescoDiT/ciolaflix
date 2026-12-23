import { expectTypeOf, it } from "vitest";
import type { api } from "./browser";
import type { MediaSummary } from "./types";

type Api = typeof api;

// The check is in the compilation: if one of these errors disappeared, `npm run typecheck` would fail.
export function doesNotCompile(client: Api, media: MediaSummary) {
  // @ts-expect-error the field does not exist in the contract
  void media.missing;
  // @ts-expect-error the path does not exist in the contract
  void client.GET("/catalog/missing");
  // @ts-expect-error the required parameter q is missing
  void client.GET("/catalog/search", { params: { query: { locale: "it" } } });
}

it("types come from the contract", () => {
  expectTypeOf<MediaSummary["title"]>().toEqualTypeOf<string>();
  expectTypeOf<MediaSummary["posterPath"]>().toEqualTypeOf<string | null>();
});
