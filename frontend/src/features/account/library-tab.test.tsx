import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { renderApp } from "@/test/render";
import { LibraryTab } from "./library-tab";

it.each([
  ["UPSTREAM_UNAVAILABLE", 502, "Il catalogo non risponde"],
  ["INTERNAL", 500, "Questa sezione non si è caricata"],
] as const)("a list that does not load says why, if it is the catalogue (%s)", async (code, status, title) => {
  const refetch = vi.fn();
  const { user } = renderApp(
    <LibraryTab
      query={{ error: new ApiError({ code, status }), isPlaceholderData: false, refetch }}
      page={1}
      onPageChange={() => {}}
      empty={{ figure: "heart", title: "", text: "", action: "", href: "/" }}
      renderItem={() => null}
    />,
  );
  expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Riprova" }));
  expect(refetch).toHaveBeenCalledOnce();
});
