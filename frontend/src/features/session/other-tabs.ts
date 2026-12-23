function openChannel() {
  try {
    return new BroadcastChannel("ciolaflix-session-end");
  } catch {
    // Storage disabled, cookies included: nobody can log in, so there is nothing to announce.
    return null;
  }
}

/** One for the whole page: a channel does not receive its own messages. The server has no other tabs. */
const channel = typeof window === "undefined" ? null : openChannel();

/**
 * Tells the other tabs that the session is over. They share its cookies: left as they are, they would go on showing this user and
 * would save into the account of the next one.
 */
export function announceSessionEnd() {
  channel?.postMessage(null);
}

export function onSessionEndElsewhere(listener: () => void): () => void {
  channel?.addEventListener("message", listener);
  return () => channel?.removeEventListener("message", listener);
}
