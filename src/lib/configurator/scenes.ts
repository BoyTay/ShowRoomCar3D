/** The surroundings a visitor can put the car in, in menu order. */
export const ROOM_SCENES = ["dark", "light", "parking", "sunset"] as const;
export type RoomScene = (typeof ROOM_SCENES)[number];

/** Whether white or black text reads better over the scene. */
export const SCENE_TONE: Record<RoomScene, "dark" | "light"> = {
  dark: "dark",
  light: "light",
  parking: "dark",
  sunset: "dark",
};

/** Sceneries made from a photo; the others are built in 3D and need no files. */
export type PhotoScene = Extract<RoomScene, "parking" | "sunset">;

export const isPhotoScene = (scene: RoomScene): scene is PhotoScene =>
  scene === "parking" || scene === "sunset";

/** Files made by scripts/scenes/build.mjs. */
export const scenePhotoUrls = (scene: PhotoScene) => ({
  light: `/scenes/${scene}.hdr`,
  backdrop: `/scenes/${scene}.webp`,
});
