/** The surroundings a visitor can put the car in, in menu order. */
export const ROOM_SCENES = ["dark", "light"] as const;
export type RoomScene = (typeof ROOM_SCENES)[number];

/** Whether white or black text reads better over the scene. */
export const SCENE_TONE: Record<RoomScene, "dark" | "light"> = {
  dark: "dark",
  light: "light",
};
