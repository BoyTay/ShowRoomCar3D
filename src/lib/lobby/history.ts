/**
 * What the lobby keeps in `history.state` for its entries: the hall with a
 * car open (`slug`) or without one (`null`). Next.js adds keys of its own to
 * every state it sees, so a reader must ignore extra keys.
 */
export type LobbyHistoryState = { lobby: true; slug: string | null };

export function carHistoryState(slug: string | null): LobbyHistoryState {
  return { lobby: true, slug };
}

/** The lobby's part of a history state, or null when the entry is not the lobby's. */
export function readLobbyState(state: unknown): LobbyHistoryState | null {
  if (typeof state !== "object" || state === null) return null;
  const { lobby, slug } = state as { lobby?: unknown; slug?: unknown };
  if (lobby !== true) return null;
  if (slug === null) return carHistoryState(null);
  if (typeof slug !== "string" || slug === "") return null;
  return carHistoryState(slug);
}
