import "server-only";

import { cookies } from "next/headers";
import { orNull, unwrap } from "./errors";
import { ACCESS_COOKIE, backendClient, withSession } from "./server";
import type { UserProfile } from "./types";

/**
 * Role of whoever requests the page, read from the backend. null when it cannot be known: a guest, or a session to renew,
 * which only the browser can do because the refresh cookie does not reach pages.
 */
export async function getSessionRole(): Promise<UserProfile["role"] | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const user = await orNull(unwrap(backendClient(withSession(token)).GET("/me")));
  return user?.role ?? null;
}
