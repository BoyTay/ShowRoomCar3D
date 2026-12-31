import { expect, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";
import { adminClient, randomToken, SOLVANE_MODEL_ID } from "./helpers/supabase";

/** What an app reads: the tags in the page's first bytes, without a browser. */
async function shared(request: APIRequestContext, path: string) {
  const headers = { "User-Agent": "Zalo link preview" };
  const html = await (await request.get(path, { headers })).text();
  const head = html.slice(0, html.indexOf("</head>"));
  const tag = (name: string) =>
    new RegExp(`<meta property="og:${name}" content="([^"]*)"`).exec(head)?.[1];
  const image = new URL(tag("image")!);
  return { title: tag("title"), image: image.pathname + image.search };
}

async function expectPicture(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  expect(response.headers()["content-type"]).toBe("image/jpeg");
  const body = await response.body();
  // Several apps leave out bigger ones.
  expect(body.length).toBeLessThan(300_000);
  const { width, height } = await sharp(body).metadata();
  expect([width, height]).toEqual([1200, 630]);
}

test("đường dẫn chia sẻ có tên và ảnh: sảnh, xe, phòng 3D", async ({
  request,
}) => {
  const hall = await shared(request, "/");
  expect(hall.title).toBe("Hiếu Phan | Showroom siêu xe 3D");
  await expectPicture(request, hall.image);

  const slug = "solvane-aria-gt-2025";
  const car = await shared(request, `/cars/${slug}`);
  expect(car.title).toBe("Solvane Aria GT 2025");
  expect(car.image).toContain(`/og/vi/${slug}.jpg`);
  await expectPicture(request, car.image);

  const room = await shared(request, `/en/cars/${slug}/3d`);
  expect(room.image).toContain(`/og/en/${slug}.jpg`);
});

test("xe đang ẩn không có ảnh chia sẻ", async ({ request }) => {
  const db = adminClient();
  const slug = `e2e-share-${randomToken()}`;
  await db.from("cars").insert({
    model_id: SOLVANE_MODEL_ID,
    slug,
    year: 2025,
    price: 12_000_000_000,
    condition: "new",
    fuel_type: "petrol",
    is_published: false,
  });
  try {
    expect((await request.get(`/og/vi/${slug}.jpg`)).status()).toBe(404);
  } finally {
    await db.from("cars").delete().eq("slug", slug);
  }
});
