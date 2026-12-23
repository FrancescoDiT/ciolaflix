import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/query-keys";
import { mockApi } from "@/test/api";
import { useSession } from "./use-session";

function Status() {
  return <p>{useSession().status}</p>;
}

it("una parte attivata tardi parte dallo stesso stato del server, poi mostra la sessione già nota", async () => {
  mockApi();
  const app = (client: QueryClient) => (
    <QueryClientProvider client={client}>
      <Status />
    </QueryClientProvider>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(app(new QueryClient()));
  expect(container).toHaveTextContent("loading");

  const client = new QueryClient();
  client.setQueryData(queryKeys.session, null);
  const onRecoverableError = vi.fn();
  await act(async () => hydrateRoot(container, app(client), { onRecoverableError }));
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container).toHaveTextContent("guest");
});
