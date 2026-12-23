import { expectTypeOf, it } from "vitest";
import type { api } from "./browser";
import type { MediaSummary } from "./types";

type Api = typeof api;

// Il controllo è nella compilazione: se uno di questi errori sparisse, `npm run typecheck` fallirebbe.
export function doesNotCompile(client: Api, media: MediaSummary) {
  // @ts-expect-error il campo non esiste nel contratto
  void media.titolo;
  // @ts-expect-error il percorso non esiste nel contratto
  void client.GET("/catalog/inesistente");
  // @ts-expect-error manca il parametro obbligatorio q
  void client.GET("/catalog/search", { params: { query: { locale: "it" } } });
}

it("i tipi vengono dal contratto", () => {
  expectTypeOf<MediaSummary["title"]>().toEqualTypeOf<string>();
  expectTypeOf<MediaSummary["posterPath"]>().toEqualTypeOf<string | null>();
});
