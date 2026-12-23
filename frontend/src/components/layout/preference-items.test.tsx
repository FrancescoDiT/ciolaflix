import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { mockApi } from "@/test/api";
import { goOffline } from "@/test/offline";
import { renderApp } from "@/test/render";
import { AccountMenu } from "./account-menu";

it("a language refused without a connection does not take the focus on the next page", async () => {
  mockApi();
  const { user, unmount } = renderApp(<AccountMenu />);
  await user.click(await screen.findByRole("button", { name: "Lingua e tema" }));
  const goOnline = goOffline();
  await user.click(await screen.findByRole("menuitemradio", { name: "English" }));
  expect(await screen.findByText("Connessione non riuscita. Controlla la rete e riprova.")).toBeInTheDocument();
  goOnline();
  unmount();
  renderApp(<AccountMenu />);
  expect(screen.getByRole("button", { name: "Lingua e tema" })).not.toHaveFocus();
});
