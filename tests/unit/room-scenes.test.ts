import { statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isPhotoScene,
  ROOM_SCENES,
  scenePhotoUrls,
} from "@/lib/configurator/scenes";

const MAX_BYTES = 1.5 * 1024 * 1024;

describe("room scenes", () => {
  it.each(ROOM_SCENES.filter(isPhotoScene))(
    "%s has its files, at most 1.5 MB together",
    (scene) => {
      const sizes = Object.values(scenePhotoUrls(scene)).map(
        (url) => statSync(path.join("public", url)).size,
      );
      expect(Math.min(...sizes)).toBeGreaterThan(0);
      expect(sizes.reduce((a, b) => a + b)).toBeLessThanOrEqual(MAX_BYTES);
    },
  );
});
