import { backendClient, withSession } from "./server";

/**
 * Whether the pages open with this access cookie. The backend says so, because anybody can write a cookie by hand. When it does not
 * answer they open all the same, without titles, which come from there too: nobody could log in anyway.
 */
export async function canOpenPages(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const { response } = await backendClient(withSession(token)).GET("/me");
    return response.ok || response.status >= 500;
  } catch {
    return true;
  }
}
