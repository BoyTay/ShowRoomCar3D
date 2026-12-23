import { beforeAll, describe, expect, it } from "vitest";
import { imageStorageUrl, publicAssetUrl, storageUrl } from "@/lib/assets";

const STORAGE = "http://127.0.0.1:54321/storage/v1/object/public";

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_x";
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
});

describe("publicAssetUrl", () => {
  it("serves car photos from the site's own address", () => {
    expect(publicAssetUrl("car-media", "cars/1/images/a.webp")).toBe(
      "/media/cars/1/images/a.webp",
    );
  });

  it("does so for the full URL an upload saved", () => {
    const saved = storageUrl("car-media", "cars/1/cover/a-640.webp");
    expect(saved).toBe(`${STORAGE}/car-media/cars/1/cover/a-640.webp`);
    expect(publicAssetUrl("car-media", saved)).toBe(
      "/media/cars/1/cover/a-640.webp",
    );
  });

  it("leaves its own result alone", () => {
    const url = publicAssetUrl("car-media", "cars/1/a.webp");
    expect(publicAssetUrl("car-media", url)).toBe(url);
  });

  it("takes models and videos straight from Storage", () => {
    expect(publicAssetUrl("car-models", "cars/1/model.glb")).toBe(
      `${STORAGE}/car-models/cars/1/model.glb`,
    );
    expect(publicAssetUrl("car-media", "cars/1/video/a.mp4")).toBe(
      `${STORAGE}/car-media/cars/1/video/a.mp4`,
    );
  });

  it("returns other absolute URLs unchanged", () => {
    for (const url of [
      "https://cdn.example.com/a.glb",
      "https://cdn.example.com/a.webp",
    ]) {
      expect(publicAssetUrl("car-media", url)).toBe(url);
    }
  });
});

describe("imageStorageUrl", () => {
  it("points at the photo in the car-media bucket", () => {
    expect(imageStorageUrl(["cars", "1", "a.webp"])).toBe(
      `${STORAGE}/car-media/cars/1/a.webp`,
    );
  });

  it.each([
    [["cars", "1", "a.mp4"]],
    [["..", "car-models", "a.webp"]],
    [["cars", "..%2Fa.webp"]],
    [["cars", "../a.webp"]],
    [["cars", "a.webp?x=.webp"]],
    [["cars", "", "a.webp"]],
  ])("refuses %j", (segments) => {
    expect(imageStorageUrl(segments)).toBeNull();
  });
});
