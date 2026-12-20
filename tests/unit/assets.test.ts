import { describe, expect, it } from "vitest";
import { publicAssetUrl } from "@/lib/assets";

describe("publicAssetUrl", () => {
  it("builds a Supabase public storage URL", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_x";
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    expect(publicAssetUrl("car-media", "cars/1/images/a.webp")).toBe(
      "http://127.0.0.1:54321/storage/v1/object/public/car-media/cars/1/images/a.webp",
    );
  });

  it("returns absolute URLs unchanged", () => {
    expect(publicAssetUrl("car-models", "https://cdn.example.com/a.glb")).toBe(
      "https://cdn.example.com/a.glb",
    );
  });
});
