import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { expect, it } from "vitest";
import { LibraryButton } from "@/components/media/library-buttons";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { useSavedList } from "./use-library";

const MATRIX = { mediaType: "movie", tmdbId: 603 } as const;
const ADD = "Aggiungi Matrix ai preferiti";
const REMOVE = "Togli Matrix dai preferiti";

const refuse = () => HttpResponse.error();
const accept = () => undefined;

/** The list of the profile, which is read again after each press. */
function List() {
  useSavedList("favorites", 1);
  return null;
}

/** The heart of The Matrix. Nothing is answered until `answer`, then each press in its turn. */
function show(...answers: (typeof refuse | typeof accept)[]) {
  const server = mockApi({ signedIn: true });
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  server.override(http.all("*/api/v1/me/favorites/*", () => held.then(() => answers.shift()?.())));
  const { user } = renderApp(
    <>
      <LibraryButton list="favorites" media={{ ...MATRIX, title: "Matrix" }} />
      <List />
    </>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  return { server, answer, press };
}

it("after two quick presses that both fail the heart is as before, even if the lists cannot be read again", async () => {
  const { server, answer, press } = show(refuse, refuse);
  await press(ADD);
  await press(REMOVE);
  await screen.findByRole("button", { name: ADD });
  server.override(http.get("*/api/v1/me/library/status", refuse));
  answer();
  await waitFor(() => expect(screen.getAllByText("Si è verificato un errore. Riprova fra poco.")).toHaveLength(2));
  await waitFor(() => expect(screen.getByRole("button")).toHaveAttribute("data-saved", "false"));
});

it("after a failure the heart does not wait for the list of the profile to be read again", async () => {
  const { server, answer, press } = show(refuse);
  await press(ADD);
  server.override(http.get("*/api/v1/me/favorites", () => new Promise<undefined>(() => {})));
  answer();
  await waitFor(() => expect(screen.getByRole("button")).toHaveAttribute("data-saved", "false"));
});

it("of several quick presses the last one stays, even if the first fails", async () => {
  const { server, answer, press } = show(refuse, accept, accept);
  await press(ADD);
  await press(REMOVE);
  await press(ADD);
  answer();
  await waitFor(() => expect(server.state.accounts[0]?.favorites).toContainEqual(MATRIX));
  await waitFor(() => expect(screen.getByRole("button")).toHaveAttribute("data-saved", "true"));
});
