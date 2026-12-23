import "server-only";

import createClient from "openapi-fetch";
import { cookies } from "next/headers";
import { ApiError, unwrap } from "./errors";
import type { paths } from "./schema";
import { backendRequest } from "./server";
import type { UserProfile } from "./types";

const ACCESS_COOKIE = "ciolaflix_access";

/**
 * Ruolo di chi chiede la pagina, letto dal backend. null quando non si può sapere: ospite, oppure sessione da rinnovare,
 * cosa che può fare solo il browser perché il cookie di refresh non arriva alle pagine. Il risultato non va mai in cache.
 */
export async function getSessionRole(): Promise<UserProfile["role"] | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const client = createClient<paths>(backendRequest({ cache: "no-store" }));
  try {
    return (await unwrap(client.GET("/me", { headers: { Cookie: `${ACCESS_COOKIE}=${token}` } }))).role;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
