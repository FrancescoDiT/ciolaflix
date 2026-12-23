/**
 * Position that brings into view the cards after or before the visible ones, with the first of them at the start of the row. A
 * card that `from` shows only in part counts as not yet seen, so none is skipped.
 */
export function scrollTargetByCards(track: HTMLElement, from: number, direction: 1 | -1): number {
  const gutter = Number.parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
  const start = track.getBoundingClientRect().left + gutter - track.scrollLeft;
  const cards = Array.from(track.children, (card) => card.getBoundingClientRect());
  const positions = cards.map(({ left }) => left - start);
  const [first = 0, second = first + 1] = positions;
  const step = second - first;
  const gap = step - (cards[0]?.width ?? 0);
  const visible = Math.max(1, Math.floor((track.clientWidth - 2 * gutter + gap + 1) / step));

  // Positions are fractions of a pixel: one of difference is still the same card.
  const current = direction === 1 ? positions.findLastIndex((position) => position <= from + 1) : positions.findIndex((position) => position >= from - 1);
  const index = Math.max(0, Math.min(positions.length - 1, current + direction * visible));
  return Math.max(0, Math.min(positions[index] ?? 0, track.scrollWidth - track.clientWidth));
}
