type Place = { cards: string; position: number };

/** Where the user left the rows, for as long as the page is not loaded again. */
const places = new Map<string, Place>();

/**
 * Going back finds the same history entry, a link opens a new one. The address is there for the language, which changes it inside
 * the same entry. In browsers without the Navigation API nothing is remembered and the rows start from the first card.
 */
function placeKey(row: string): string | null {
  const entry = (window as { navigation?: { currentEntry: NavigationHistoryEntry | null } }).navigation?.currentEntry;
  return entry ? `${entry.key} ${entry.url} ${row}` : null;
}

/** From the start of a card to the start of the next one. */
function cardStep(track: HTMLElement): number {
  const [first, second] = track.children;
  return first instanceof HTMLElement && second instanceof HTMLElement ? second.offsetLeft - first.offsetLeft : 0;
}

/** `cards` says what the row shows: with anything else the place is not good any more. */
export function rememberPlace(track: HTMLElement, row: string, cards: string) {
  const key = placeKey(row);
  const step = cardStep(track);
  // In cards and not in pixels: the screen can be turned before coming back.
  if (key && step > 0) places.set(key, { cards, position: track.scrollLeft / step });
}

export function restorePlace(track: HTMLElement, row: string, cards: string) {
  const key = placeKey(row);
  const place = key ? places.get(key) : undefined;
  if (place?.cards === cards) track.scrollLeft = place.position * cardStep(track);
}
