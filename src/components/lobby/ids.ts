/** Anchor of the 2D grid under the hero; the 2D notice links to it. */
export const LOBBY_GRID_ID = "lobby-grid";

/** Id of the hall's keyboard-focusable group (focus goes back here after a retry). */
export const LOBBY_HALL_ID = "lobby-hall";

/** Id of the key help under the hall; the hall's aria-describedby points here. */
export const LOBBY_KEYS_ID = "lobby-keys";

/** Id of the panel's heading; the panel is labelled by it and focuses it on open. */
export const CAR_PANEL_HEADING_ID = "lobby-car-panel-heading";

/** Id of a car's button in the hall's keyboard list (focus returns there on close). */
export function carButtonId(slug: string): string {
  return `lobby-car-button-${slug}`;
}
