import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { storageUrl } from "@/lib/assets";

const CAR = "00000000-0000-4000-8000-0000000000c1";
const OTHER_CAR = "00000000-0000-4000-8000-0000000000c2";
const STAFF = "00000000-0000-4000-8000-0000000000a1";
const MEDIA_ID = "00000000-0000-4000-8000-0000000000e1";

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_x";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";

type Op = {
  table: string;
  op: "select" | "insert" | "update" | "delete";
  payload?: unknown;
  filters: [string, unknown][];
  single: boolean;
};
type Reply = { data?: unknown; error?: { code?: string; message: string } };

const mocks = vi.hoisted(() => ({
  isStaff: true,
  log: [] as string[],
  ops: [] as Op[],
  handler: (() => ({})) as (op: Op) => Reply,
  files: new Map<string, Uint8Array>(),
  signed: { error: null } as { error: { message: string } | null },
  removeError: null as { message: string } | null,
  moveError: null as { message: string } | null,
  moves: [] as { bucket: string; from: string; to: string }[],
  downloads: [] as string[],
  removes: [] as { bucket: string; paths: string[] }[],
  signedFor: [] as { bucket: string; path: string }[],
  tags: [] as string[],
  audits: [] as {
    action: string;
    entity: string;
    entityId?: string;
    details?: unknown;
  }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: vi.fn(),
  updateTag: vi.fn((tag: string) => {
    mocks.tags.push(tag);
  }),
}));
vi.mock("@/lib/auth/require-staff", () => {
  class ForbiddenError extends Error {}
  return {
    ForbiddenError,
    requireStaff: vi.fn(async () => {
      if (!mocks.isStaff) throw new ForbiddenError();
      return { id: STAFF, role: "staff" };
    }),
  };
});
vi.mock("@/lib/audit", () => ({
  writeAudit: vi.fn(
    async (
      _db: unknown,
      entry: {
        action: string;
        entity: string;
        entityId?: string;
        details?: unknown;
      },
    ) => {
      mocks.log.push(`audit:${entry.action}`);
      mocks.audits.push(entry);
    },
  ),
}));

function fakeFrom(table: string) {
  const op: Op = { table, op: "select", filters: [], single: false };
  const run = async () => {
    mocks.ops.push(op);
    mocks.log.push(`${op.op}:${table}`);
    const reply = mocks.handler(op);
    return { data: reply.data ?? null, error: reply.error ?? null };
  };
  const builder = {
    select: () => builder,
    insert: (payload: unknown) => {
      op.op = "insert";
      op.payload = payload;
      return builder;
    },
    update: (payload: unknown) => {
      op.op = "update";
      op.payload = payload;
      return builder;
    },
    delete: () => {
      op.op = "delete";
      return builder;
    },
    eq: (column: string, value: unknown) => {
      op.filters.push([column, value]);
      return builder;
    },
    order: () => builder,
    limit: () => builder,
    maybeSingle: () => {
      op.single = true;
      return run();
    },
    single: () => {
      op.single = true;
      return run();
    },
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      run().then(resolve, reject),
  };
  return builder;
}

function fakeClient() {
  return {
    from: fakeFrom,
    storage: {
      from: (bucket: string) => ({
        download: async (path: string) => {
          mocks.downloads.push(path);
          const bytes = mocks.files.get(path);
          return bytes
            ? { data: new Blob([bytes as BlobPart]), error: null }
            : { data: null, error: { message: "Object not found" } };
        },
        remove: async (paths: string[]) => {
          mocks.log.push(`remove:${bucket}:${paths.join(",")}`);
          mocks.removes.push({ bucket, paths });
          return { data: [], error: mocks.removeError };
        },
        move: async (from: string, to: string) => {
          mocks.log.push(`move:${bucket}:${from}->${to}`);
          mocks.moves.push({ bucket, from, to });
          return mocks.moveError
            ? { data: null, error: mocks.moveError }
            : { data: { message: "Successfully moved" }, error: null };
        },
        createSignedUploadUrl: async (path: string) => {
          mocks.signedFor.push({ bucket, path });
          return mocks.signed.error
            ? { data: null, error: mocks.signed.error }
            : { data: { signedUrl: "u", token: "tok", path }, error: null };
        },
      }),
    },
  };
}

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => fakeClient()),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: vi.fn(() => fakeClient()),
}));

import {
  attachUpload,
  createUploadUrl,
  moveMedia,
  removeMedia,
  updateMediaMeta,
} from "@/app/[locale]/admin/cars/[id]/upload-actions";

const fixture = (dir: "glb" | "media", name: string) =>
  new Uint8Array(readFileSync(join(__dirname, "../fixtures", dir, name)));

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

function mp4(brand: string): Uint8Array {
  return Uint8Array.from([
    0,
    0,
    0,
    0x18,
    ...ascii("ftyp"),
    ...ascii(brand),
    0,
    0,
    0,
    0,
  ]);
}

/** A JPEG header that declares `width` x `height` (enough for readImageSize). */
function jpeg(width: number, height: number, extra = 0): Uint8Array {
  const head = [
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    0x03,
    0x01,
    0x11,
    0x00,
    0x02,
    0x11,
    0x00,
    0x03,
    0x11,
    0x00,
  ];
  const out = new Uint8Array(head.length + extra);
  out.set(head);
  return out;
}

type World = {
  car?: {
    id: string;
    glb_url: string | null;
    thumbnail_url?: string | null;
  } | null;
  media?: { id: string; sort_order: number; url?: string }[];
  mediaRow?: { id: string; car_id: string; type: string; url: string } | null;
  carUpdateError?: { code?: string; message: string };
  mediaInsertError?: { code?: string; message: string };
  /** Updating the sort order of this media id fails (the writes before it went through). */
  sortFailsFor?: string;
  /** `updateMediaMeta` finds no row (unknown id, or RLS hides it). */
  metaMissing?: boolean;
};

function world(w: World = {}) {
  const car = "car" in w ? w.car : { id: CAR, glb_url: null };
  const media = w.media ?? [];
  mocks.handler = (op) => {
    const key = `${op.op}:${op.table}`;
    switch (key) {
      case "select:cars":
        return { data: car };
      case "update:cars":
        return w.carUpdateError
          ? { error: w.carUpdateError }
          : { data: car ? [{ id: car.id }] : [] };
      case "select:car_media":
        return { data: op.single ? (w.mediaRow ?? null) : media };
      case "update:car_media":
        if (w.sortFailsFor && op.filters.some((f) => f[1] === w.sortFailsFor))
          return { error: { message: "boom" } };
        return {
          data: w.metaMissing ? [] : [{ id: MEDIA_ID, car_id: CAR }],
        };
      case "insert:car_media":
        return w.mediaInsertError
          ? { error: w.mediaInsertError }
          : { data: { id: "new-media" } };
      case "delete:car_media":
        return { data: [{ id: MEDIA_ID }] };
      default:
        return {};
    }
  };
}

const opsOf = (key: string) =>
  mocks.ops.filter((o) => `${o.op}:${o.table}` === key);

const path = (kind: string, name = "abc-123", ext = "webp") =>
  `cars/${CAR}/${kind}/${name}.${ext}`;

beforeEach(() => {
  mocks.isStaff = true;
  mocks.log.length = 0;
  mocks.ops.length = 0;
  mocks.files.clear();
  mocks.signed.error = null;
  mocks.removeError = null;
  mocks.moveError = null;
  mocks.moves.length = 0;
  mocks.downloads.length = 0;
  mocks.removes.length = 0;
  mocks.signedFor.length = 0;
  mocks.audits.length = 0;
  mocks.tags.length = 0;
  world();
});

describe("createUploadUrl", () => {
  const input = { carId: CAR, kind: "image", filename: "a.webp", size: 1000 };

  it("is staff only", async () => {
    mocks.isStaff = false;
    expect(await createUploadUrl(input)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(mocks.signedFor).toEqual([]);
  });

  it("needs an existing car", async () => {
    world({ car: null });
    expect(await createUploadUrl(input)).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(await createUploadUrl({ ...input, carId: "../etc" })).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(mocks.signedFor).toEqual([]);
  });

  it.each([
    [{ kind: "script" }, "bad_kind"],
    [{ filename: "a.png" }, "bad_ext"],
    [{ size: 5 * 1024 * 1024 + 1 }, "too_large"],
  ])("rejects %j", async (patch, error) => {
    expect(await createUploadUrl({ ...input, ...patch })).toEqual({
      ok: false,
      error,
    });
    expect(mocks.signedFor).toEqual([]);
  });

  it("signs a server-chosen path and ignores the file name", async () => {
    const res = await createUploadUrl({
      ...input,
      kind: "model",
      filename: "../../evil.GLB",
      size: 100,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.bucket).toBe("car-models");
    expect(res.data.token).toBe("tok");
    expect(res.data.path).toMatch(
      new RegExp(`^cars/${CAR}/model/[0-9a-f-]{36}\\.glb$`),
    );
    expect(mocks.signedFor).toEqual([
      { bucket: "car-models", path: res.data.path },
    ]);
  });

  it("builds the path from the database's lower-case id, not the caller's", async () => {
    const res = await createUploadUrl({ ...input, carId: CAR.toUpperCase() });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.path.startsWith(`cars/${CAR}/image/`)).toBe(true);
  });

  it("returns a failure when Storage refuses to sign", async () => {
    mocks.signed.error = { message: "boom" };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await createUploadUrl(input)).toEqual({
      ok: false,
      error: "failed",
    });
  });
});

describe("attachUpload: validation before and after download", () => {
  it("is staff only", async () => {
    mocks.isStaff = false;
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "forbidden" });
    expect(mocks.downloads).toEqual([]);
  });

  it("needs an existing car", async () => {
    world({ car: null });
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "not_found" });
    expect(mocks.downloads).toEqual([]);
  });

  it("rejects an unknown kind", async () => {
    const res = await attachUpload({
      carId: CAR,
      kind: "script",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "bad_kind" });
    expect(mocks.downloads).toEqual([]);
  });

  it.each([
    ["another car", `cars/${OTHER_CAR}/image/abc-123.webp`],
    ["another kind", path("video", "abc", "webp")],
    ["a traversal", `cars/${CAR}/image/../../${OTHER_CAR}/image/abc.webp`],
    ["extra segments", `cars/${CAR}/image/x/abc.webp`],
  ])("rejects a path of %s without downloading", async (_name, bad) => {
    const res = await attachUpload({ carId: CAR, kind: "image", path: bad });
    expect(res).toEqual({ ok: false, error: "forbidden_path" });
    expect(mocks.downloads).toEqual([]);
    expect(mocks.removes).toEqual([]);
  });

  it("accepts an upper-case car id and checks paths against the stored lower-case id", async () => {
    mocks.files.set(path("image"), fixture("media", "tiny.webp"));
    const ok = await attachUpload({
      carId: CAR.toUpperCase(),
      kind: "image",
      path: path("image"),
    });
    expect(ok).toEqual({ ok: true, data: { warnings: [] } });

    const upper = `cars/${CAR.toUpperCase()}/image/abc-123.webp`;
    const bad = await attachUpload({
      carId: CAR.toUpperCase(),
      kind: "image",
      path: upper,
    });
    expect(bad).toEqual({ ok: false, error: "forbidden_path" });
    expect(mocks.removes).toEqual([]);
  });

  describe("a path that is already in use", () => {
    it("is refused for a model and nothing is deleted", async () => {
      const used = path("model", "live", "glb");
      world({ car: { id: CAR, glb_url: storageUrl("car-models", used) } });
      mocks.files.set(used, fixture("glb", "ok.glb"));
      const res = await attachUpload({ carId: CAR, kind: "model", path: used });
      expect(res).toEqual({ ok: false, error: "forbidden_path" });
      expect(mocks.downloads).toEqual([]);
      expect(mocks.removes).toEqual([]);
      expect(opsOf("update:cars")).toEqual([]);
    });

    it("is refused for an image already in the gallery", async () => {
      world({
        media: [
          {
            id: "m1",
            sort_order: 0,
            url: storageUrl("car-media", path("image")),
          },
        ],
      });
      mocks.files.set(path("image"), fixture("media", "tiny.webp"));
      const res = await attachUpload({
        carId: CAR,
        kind: "image",
        path: path("image"),
      });
      expect(res).toEqual({ ok: false, error: "forbidden_path" });
      expect(mocks.downloads).toEqual([]);
      expect(mocks.removes).toEqual([]);
      expect(opsOf("insert:car_media")).toEqual([]);
    });

    it("is refused for a cover whose main file is already a gallery row", async () => {
      world({
        media: [
          {
            id: "m1",
            sort_order: 0,
            url: storageUrl("car-media", path("cover", "big")),
          },
        ],
      });
      const res = await attachUpload({
        carId: CAR,
        kind: "cover",
        path: path("cover", "big"),
        path640: path("cover", "fresh"),
      });
      expect(res).toEqual({ ok: false, error: "forbidden_path" });
      expect(mocks.removes).toEqual([]);
      expect(opsOf("insert:car_media")).toEqual([]);
    });

    it("is refused for a cover whose 640 copy is the car's thumbnail", async () => {
      world({
        car: {
          id: CAR,
          glb_url: null,
          thumbnail_url: storageUrl("car-media", path("cover", "small")),
        },
      });
      const res = await attachUpload({
        carId: CAR,
        kind: "cover",
        path: path("cover", "fresh"),
        path640: path("cover", "small"),
      });
      expect(res).toEqual({ ok: false, error: "forbidden_path" });
      expect(mocks.removes).toEqual([]);
      expect(opsOf("update:cars")).toEqual([]);
    });
  });

  it("checks path640 against the same prefix before any download", async () => {
    mocks.files.set(path("cover", "main"), fixture("media", "tiny.webp"));
    for (const bad of [
      `cars/${OTHER_CAR}/cover/small.webp`,
      `cars/${CAR}/cover/../../${OTHER_CAR}/cover/small.webp`,
      `cars/${CAR}/image/small.webp`,
      `cars/${CAR}/cover/a/small.webp`,
    ]) {
      const res = await attachUpload({
        carId: CAR,
        kind: "cover",
        path: path("cover", "main"),
        path640: bad,
      });
      expect(res).toEqual({ ok: false, error: "forbidden_path" });
    }
    expect(mocks.downloads).toEqual([]);
    expect(mocks.removes).toEqual([]);
  });

  it("refuses a cover whose two paths are the same file", async () => {
    mocks.files.set(path("cover", "same"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: path("cover", "same"),
      path640: path("cover", "same"),
    });
    expect(res).toEqual({ ok: false, error: "forbidden_path" });
    expect(mocks.downloads).toEqual([]);
  });

  it("reports a missing object as missing", async () => {
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "missing" });
    expect(opsOf("insert:car_media")).toEqual([]);
  });

  it("rejects a PNG for an image and deletes it", async () => {
    mocks.files.set(path("image"), fixture("media", "tiny.png"));
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "bad_type" });
    expect(mocks.removes).toEqual([
      { bucket: "car-media", paths: [path("image")] },
    ]);
    expect(opsOf("insert:car_media")).toEqual([]);
  });

  it("re-checks the real size, not the client's claim", async () => {
    mocks.files.set(path("image"), jpeg(100, 100, 5 * 1024 * 1024));
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "too_large" });
    expect(mocks.removes).toHaveLength(1);
    expect(opsOf("insert:car_media")).toEqual([]);
  });

  it("rejects a video whose brand is not MP4 (QuickTime, HEIC)", async () => {
    for (const brand of ["qt  ", "heic"]) {
      mocks.removes.length = 0;
      mocks.files.set(path("video", "v", "mp4"), mp4(brand));
      const res = await attachUpload({
        carId: CAR,
        kind: "video",
        path: path("video", "v", "mp4"),
      });
      expect(res).toEqual({ ok: false, error: "bad_type" });
      expect(mocks.removes).toHaveLength(1);
    }
    expect(opsOf("insert:car_media")).toEqual([]);
  });

  it("rejects a panorama that is not 2:1", async () => {
    mocks.files.set(path("panorama", "p", "jpg"), fixture("media", "tiny.jpg"));
    const res = await attachUpload({
      carId: CAR,
      kind: "panorama",
      path: path("panorama", "p", "jpg"),
    });
    expect(res).toEqual({ ok: false, error: "bad_ratio" });
    expect(mocks.removes).toHaveLength(1);
    expect(opsOf("insert:car_media")).toEqual([]);
  });

  it("rejects a panorama larger than 8192x4096", async () => {
    mocks.files.set(path("panorama", "p", "jpg"), jpeg(9000, 4500));
    const res = await attachUpload({
      carId: CAR,
      kind: "panorama",
      path: path("panorama", "p", "jpg"),
    });
    expect(res).toEqual({ ok: false, error: "bad_ratio" });
  });

  it("rejects a GLB without compression and keeps the database unchanged", async () => {
    mocks.files.set(
      path("model", "m", "glb"),
      fixture("glb", "no-compression.glb"),
    );
    const res = await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "m", "glb"),
    });
    expect(res).toMatchObject({ ok: false, error: "invalid_glb" });
    if (!res.ok)
      expect(res.issues?.map((i) => i.code)).toEqual(["no_compression"]);
    expect(mocks.removes).toEqual([
      { bucket: "car-models", paths: [path("model", "m", "glb")] },
    ]);
    expect(opsOf("update:cars")).toEqual([]);
  });

  it("rejects a GLB with oversized textures", async () => {
    mocks.files.set(
      path("model", "m", "glb"),
      fixture("glb", "big-texture.glb"),
    );
    const res = await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "m", "glb"),
    });
    expect(res).toMatchObject({ ok: false, error: "invalid_glb" });
    if (!res.ok)
      expect(res.issues?.map((i) => i.code)).toContain("texture_too_large");
    expect(opsOf("update:cars")).toEqual([]);
  });
});

describe("attachUpload: success paths", () => {
  it("appends an image after the last item with its credit", async () => {
    world({
      media: [
        { id: "m1", sort_order: 0 },
        { id: "m2", sort_order: 4 },
      ],
    });
    mocks.files.set(path("image"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
      alt: { vi: "Mặt trước", en: "Front" },
      credit: " Ảnh showroom ",
      license: "Owned",
      sourceUrl: "https://example.com/a",
    });
    expect(res).toEqual({ ok: true, data: { warnings: [] } });
    expect(opsOf("insert:car_media")[0]?.payload).toEqual({
      car_id: CAR,
      type: "image",
      url: storageUrl("car-media", path("image")),
      sort_order: 5,
      alt: { vi: "Mặt trước", en: "Front" },
      credit: "Ảnh showroom",
      license: "Owned",
      source_url: "https://example.com/a",
    });
    expect(mocks.removes).toEqual([]);
    expect(mocks.audits[0]).toMatchObject({
      action: "media.attach",
      entity: "car_media",
    });
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("keeps only http(s) source URLs", async () => {
    mocks.files.set(path("image"), fixture("media", "tiny.webp"));
    await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
      sourceUrl: "javascript:alert(1)",
    });
    expect(opsOf("insert:car_media")[0]?.payload).toMatchObject({
      source_url: null,
    });
  });

  it("accepts a 2:1 panorama as a panorama row", async () => {
    mocks.files.set(
      path("panorama", "p", "jpg"),
      fixture("media", "pano-2x1.jpg"),
    );
    const res = await attachUpload({
      carId: CAR,
      kind: "panorama",
      path: path("panorama", "p", "jpg"),
    });
    expect(res).toEqual({ ok: true, data: { warnings: [] } });
    expect(opsOf("insert:car_media")[0]?.payload).toMatchObject({
      type: "panorama",
      sort_order: 0,
    });
  });

  it("accepts an MP4 video", async () => {
    mocks.files.set(path("video", "v", "mp4"), mp4("isom"));
    const res = await attachUpload({
      carId: CAR,
      kind: "video",
      path: path("video", "v", "mp4"),
    });
    expect(res.ok).toBe(true);
    expect(opsOf("insert:car_media")[0]?.payload).toMatchObject({
      type: "video",
      url: storageUrl("car-media", path("video", "v", "mp4")),
    });
  });

  it("makes a cover: media row first, others shifted down, thumbnail is the 640 copy", async () => {
    world({
      media: [
        { id: "m1", sort_order: 0 },
        { id: "m2", sort_order: 1 },
      ],
    });
    const big = path("cover", "big");
    const small = path("cover", "small");
    mocks.files.set(big, fixture("media", "tiny.webp"));
    mocks.files.set(small, fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: big,
      path640: small,
    });
    expect(res).toEqual({ ok: true, data: { warnings: [] } });
    expect(opsOf("insert:car_media")[0]?.payload).toMatchObject({
      type: "image",
      url: storageUrl("car-media", big),
      sort_order: 0,
    });
    const shifts = opsOf("update:car_media");
    expect(shifts.map((o) => [o.filters, o.payload])).toEqual([
      [[["id", "m1"]], { sort_order: 1 }],
      [[["id", "m2"]], { sort_order: 2 }],
    ]);
    // The 640 copy is renamed next to the main file, so the pair can be found again later.
    const paired = path("cover", "big-640");
    expect(mocks.moves).toEqual([
      { bucket: "car-media", from: small, to: paired },
    ]);
    expect(opsOf("update:cars")[0]?.payload).toEqual({
      thumbnail_url: storageUrl("car-media", paired),
    });
    expect(mocks.removes).toEqual([]);
  });

  it("deletes the previous thumbnail when a cover is replaced", async () => {
    const old = path("cover", "old-640");
    world({
      car: {
        id: CAR,
        glb_url: null,
        thumbnail_url: storageUrl("car-media", old),
      },
    });
    mocks.files.set(path("cover", "big"), fixture("media", "tiny.webp"));
    mocks.files.set(path("cover", "small"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: path("cover", "big"),
      path640: path("cover", "small"),
    });
    expect(res.ok).toBe(true);
    expect(mocks.removes).toEqual([{ bucket: "car-media", paths: [old] }]);
    expect(mocks.log.indexOf(`remove:car-media:${old}`)).toBeGreaterThan(
      mocks.log.indexOf("update:cars"),
    );
  });

  it("still expires the public page when shifting the gallery for a cover fails half way", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    world({
      media: [
        { id: "m1", sort_order: 0 },
        { id: "m2", sort_order: 1 },
      ],
      sortFailsFor: "m2",
    });
    const big = path("cover", "big");
    const small = path("cover", "small");
    mocks.files.set(big, fixture("media", "tiny.webp"));
    mocks.files.set(small, fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: big,
      path640: small,
    });
    expect(res).toMatchObject({ ok: false });
    expect(opsOf("insert:car_media")).toEqual([]);
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("keeps the previous thumbnail and drops both new files when the move fails", async () => {
    mocks.moveError = { message: "boom" };
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.files.set(path("cover", "big"), fixture("media", "tiny.webp"));
    mocks.files.set(path("cover", "small"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: path("cover", "big"),
      path640: path("cover", "small"),
    });
    expect(res).toEqual({ ok: false, error: "failed" });
    expect(mocks.removes.flatMap((r) => r.paths).sort()).toEqual(
      [path("cover", "big"), path("cover", "small")].sort(),
    );
    expect(opsOf("insert:car_media")).toEqual([]);
    expect(opsOf("update:cars")).toEqual([]);
  });

  it("needs both cover files and cleans up what was uploaded", async () => {
    mocks.files.set(path("cover", "big"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: path("cover", "big"),
      path640: path("cover", "small"),
    });
    expect(res).toEqual({ ok: false, error: "missing" });
    expect(mocks.removes.flatMap((r) => r.paths).sort()).toEqual(
      [path("cover", "big"), path("cover", "small")].sort(),
    );
    expect(opsOf("insert:car_media")).toEqual([]);
  });

  it("deletes both cover files when one of them is invalid", async () => {
    mocks.files.set(path("cover", "big"), fixture("media", "tiny.webp"));
    mocks.files.set(path("cover", "small"), fixture("media", "tiny.png"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: path("cover", "big"),
      path640: path("cover", "small"),
    });
    expect(res).toEqual({ ok: false, error: "bad_type" });
    expect(mocks.removes.flatMap((r) => r.paths).sort()).toEqual(
      [path("cover", "big"), path("cover", "small")].sort(),
    );
    expect(opsOf("update:cars")).toEqual([]);
  });

  it("rolls the media row back when the thumbnail cannot be saved", async () => {
    world({ carUpdateError: { message: "boom" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.files.set(path("cover", "big"), fixture("media", "tiny.webp"));
    mocks.files.set(path("cover", "small"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "cover",
      path: path("cover", "big"),
      path640: path("cover", "small"),
    });
    expect(res).toEqual({ ok: false, error: "failed" });
    expect(opsOf("delete:car_media")).toHaveLength(1);
    // The 640 copy was already renamed, so the renamed file is the one to delete.
    expect(mocks.removes.flatMap((r) => r.paths).sort()).toEqual(
      [path("cover", "big"), path("cover", "big-640")].sort(),
    );
  });

  it("deletes the object when the media row cannot be saved", async () => {
    world({ mediaInsertError: { message: "boom" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.files.set(path("image"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "failed" });
    expect(mocks.removes).toEqual([
      { bucket: "car-media", paths: [path("image")] },
    ]);
  });

  it("stores a conforming GLB as glb_url", async () => {
    mocks.files.set(path("model", "m", "glb"), fixture("glb", "ok.glb"));
    const res = await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "m", "glb"),
    });
    expect(res).toEqual({ ok: true, data: { warnings: [] } });
    expect(opsOf("update:cars")[0]?.payload).toEqual({
      glb_url: storageUrl("car-models", path("model", "m", "glb")),
    });
    expect(mocks.removes).toEqual([]);
    expect(mocks.audits[0]).toMatchObject({
      action: "model.attach",
      entity: "cars",
    });
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("rejects a GLB without the body_paint material", async () => {
    mocks.files.set(
      path("model", "m", "glb"),
      fixture("glb", "missing-paint.glb"),
    );
    const res = await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "m", "glb"),
    });
    expect(res).toMatchObject({ ok: false, error: "invalid_glb" });
    expect(opsOf("update:cars")).toEqual([]);
  });

  it("deletes the previous GLB only after the update succeeded", async () => {
    const old = path("model", "old", "glb");
    world({ car: { id: CAR, glb_url: storageUrl("car-models", old) } });
    mocks.files.set(path("model", "new", "glb"), fixture("glb", "ok.glb"));
    const res = await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "new", "glb"),
    });
    expect(res.ok).toBe(true);
    expect(mocks.removes).toEqual([{ bucket: "car-models", paths: [old] }]);
    expect(mocks.log.indexOf("update:cars")).toBeGreaterThan(-1);
    expect(mocks.log.indexOf(`remove:car-models:${old}`)).toBeGreaterThan(
      mocks.log.indexOf("update:cars"),
    );
  });

  it("never deletes a previous model that is not under this car", async () => {
    world({
      car: {
        id: CAR,
        glb_url: storageUrl("car-models", `cars/${OTHER_CAR}/model/x.glb`),
      },
    });
    mocks.files.set(path("model", "new", "glb"), fixture("glb", "ok.glb"));
    await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "new", "glb"),
    });
    expect(mocks.removes).toEqual([]);
  });

  it("keeps the old GLB and drops the new one when the licence is missing", async () => {
    const old = path("model", "old", "glb");
    world({
      car: { id: CAR, glb_url: storageUrl("car-models", old) },
      carUpdateError: {
        code: "23514",
        message:
          'new row for relation "cars" violates check constraint "cars_glb_needs_attribution"',
      },
    });
    mocks.files.set(path("model", "new", "glb"), fixture("glb", "ok.glb"));
    const res = await attachUpload({
      carId: CAR,
      kind: "model",
      path: path("model", "new", "glb"),
    });
    expect(res).toEqual({ ok: false, error: "license_required" });
    expect(mocks.removes).toEqual([
      { bucket: "car-models", paths: [path("model", "new", "glb")] },
    ]);
    expect(mocks.audits).toEqual([]);
  });

  it("reports an audit failure as a failure", async () => {
    const { writeAudit } = await import("@/lib/audit");
    vi.mocked(writeAudit).mockRejectedValueOnce(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.files.set(path("image"), fixture("media", "tiny.webp"));
    const res = await attachUpload({
      carId: CAR,
      kind: "image",
      path: path("image"),
    });
    expect(res).toEqual({ ok: false, error: "failed" });
    // The change was saved, so the public page must still be refreshed.
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });
});

describe("removeMedia", () => {
  const row = {
    id: MEDIA_ID,
    car_id: CAR,
    type: "image",
    url: storageUrl("car-media", path("image", "a")),
  };

  it("is staff only", async () => {
    mocks.isStaff = false;
    expect(await removeMedia({ mediaId: MEDIA_ID })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });

  it("reports an unknown item", async () => {
    world({ mediaRow: null });
    expect(await removeMedia({ mediaId: MEDIA_ID })).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(await removeMedia({ mediaId: "nope" })).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  it("deletes the row, then its object, and records it", async () => {
    world({ mediaRow: row });
    expect(await removeMedia({ mediaId: MEDIA_ID })).toEqual({
      ok: true,
      data: null,
    });
    expect(mocks.log.indexOf("delete:car_media")).toBeLessThan(
      mocks.log.findIndex((l) => l.startsWith("remove:")),
    );
    expect(mocks.removes).toEqual([
      { bucket: "car-media", paths: [path("image", "a")] },
    ]);
    expect(mocks.audits[0]).toMatchObject({
      action: "media.remove",
      entity: "car_media",
      entityId: MEDIA_ID,
    });
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  describe("a cover", () => {
    const main = path("cover", "big", "webp");
    const paired = path("cover", "big-640", "webp");
    const cover = {
      ...row,
      url: storageUrl("car-media", main),
    };

    it("clears the thumbnail first, then removes both files", async () => {
      world({
        mediaRow: cover,
        car: {
          id: CAR,
          glb_url: null,
          thumbnail_url: storageUrl("car-media", paired),
        },
      });
      expect(await removeMedia({ mediaId: MEDIA_ID })).toEqual({
        ok: true,
        data: null,
      });
      expect(opsOf("update:cars").map((o) => o.payload)).toEqual([
        { thumbnail_url: null },
      ]);
      expect(mocks.log.indexOf("update:cars")).toBeLessThan(
        mocks.log.indexOf("delete:car_media"),
      );
      expect(mocks.removes.flatMap((r) => r.paths).sort()).toEqual(
        [main, paired].sort(),
      );
    });

    it("leaves the thumbnail alone when it belongs to a newer cover", async () => {
      world({
        mediaRow: cover,
        car: {
          id: CAR,
          glb_url: null,
          thumbnail_url: storageUrl(
            "car-media",
            path("cover", "newer-640", "webp"),
          ),
        },
      });
      expect(await removeMedia({ mediaId: MEDIA_ID })).toMatchObject({
        ok: true,
      });
      expect(opsOf("update:cars")).toEqual([]);
      expect(mocks.removes).toEqual([{ bucket: "car-media", paths: [main] }]);
    });

    it("does not touch the car for an ordinary image", async () => {
      world({ mediaRow: row });
      await removeMedia({ mediaId: MEDIA_ID });
      expect(opsOf("select:cars")).toEqual([]);
      expect(opsOf("update:cars")).toEqual([]);
    });
  });

  it("leaves objects it does not own alone", async () => {
    world({
      mediaRow: {
        ...row,
        url: storageUrl("car-media", `cars/${OTHER_CAR}/image/a.webp`),
      },
    });
    expect(await removeMedia({ mediaId: MEDIA_ID })).toMatchObject({
      ok: true,
    });
    expect(mocks.removes).toEqual([]);
  });
});

describe("updateMediaMeta", () => {
  it("is staff only", async () => {
    mocks.isStaff = false;
    expect(await updateMediaMeta({ mediaId: MEDIA_ID, credit: "x" })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(opsOf("update:car_media")).toEqual([]);
  });

  it("reports a bad id and an unknown item as not found", async () => {
    expect(await updateMediaMeta({ mediaId: "nope", credit: "x" })).toEqual({
      ok: false,
      error: "not_found",
    });
    world({ metaMissing: true });
    expect(await updateMediaMeta({ mediaId: MEDIA_ID, credit: "x" })).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(mocks.audits).toEqual([]);
  });

  it("updates only the given fields, cleaned like an upload, and records it", async () => {
    const res = await updateMediaMeta({
      mediaId: MEDIA_ID,
      alt: { vi: " Mặt trước ", en: "Front" },
      credit: " Ảnh showroom ",
      license: "CC-BY-4.0",
      sourceUrl: "https://example.com/a",
    });
    expect(res).toEqual({ ok: true, data: null });
    const [update] = opsOf("update:car_media");
    expect(update?.filters).toEqual([["id", MEDIA_ID]]);
    expect(update?.payload).toEqual({
      alt: { vi: "Mặt trước", en: "Front" },
      credit: "Ảnh showroom",
      license: "CC-BY-4.0",
      source_url: "https://example.com/a",
    });
    expect(mocks.audits[0]).toMatchObject({
      action: "media.meta",
      entity: "car_media",
      entityId: MEDIA_ID,
      details: {
        carId: CAR,
        fields: ["alt", "credit", "license", "source_url"],
      },
    });
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("leaves fields that were not sent alone", async () => {
    await updateMediaMeta({ mediaId: MEDIA_ID, credit: "Only this" });
    expect(opsOf("update:car_media")[0]?.payload).toEqual({
      credit: "Only this",
    });
  });

  it("drops a non-http source link and clears emptied fields", async () => {
    await updateMediaMeta({
      mediaId: MEDIA_ID,
      sourceUrl: "javascript:alert(1)",
      credit: "   ",
      alt: { vi: "", en: "" },
    });
    expect(opsOf("update:car_media")[0]?.payload).toEqual({
      source_url: null,
      credit: null,
      alt: null,
    });
  });

  it("does nothing when no field is given", async () => {
    expect(await updateMediaMeta({ mediaId: MEDIA_ID })).toEqual({
      ok: true,
      data: null,
    });
    expect(opsOf("update:car_media")).toEqual([]);
    expect(mocks.audits).toEqual([]);
  });

  it("reports an audit failure as a failure", async () => {
    const { writeAudit } = await import("@/lib/audit");
    vi.mocked(writeAudit).mockRejectedValueOnce(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await updateMediaMeta({ mediaId: MEDIA_ID, credit: "x" })).toEqual({
      ok: false,
      error: "failed",
    });
  });
});

describe("moveMedia", () => {
  it("is staff only", async () => {
    mocks.isStaff = false;
    expect(await moveMedia({ mediaId: "m2", to: 0 })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });

  it("swaps an item with its neighbour and records it", async () => {
    world({
      media: [
        { id: MEDIA_ID, sort_order: 0 },
        { id: "m2", sort_order: 1 },
        { id: "m3", sort_order: 2 },
      ],
      mediaRow: { id: MEDIA_ID, car_id: CAR, type: "image", url: "" },
    });
    const res = await moveMedia({ mediaId: MEDIA_ID, to: 1 });
    expect(res).toEqual({ ok: true, data: null });
    expect(
      opsOf("update:car_media").map((o) => [o.filters, o.payload]),
    ).toEqual([
      [[["id", "m2"]], { sort_order: 0 }],
      [[["id", MEDIA_ID]], { sort_order: 1 }],
    ]);
    expect(mocks.audits[0]).toMatchObject({ action: "media.move" });
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("moves an item over several others", async () => {
    world({
      media: ["m2", "m3", MEDIA_ID].map((id, sort_order) => ({
        id,
        sort_order,
      })),
      mediaRow: { id: MEDIA_ID, car_id: CAR, type: "image", url: "" },
    });
    expect(await moveMedia({ mediaId: MEDIA_ID, to: 0 })).toMatchObject({
      ok: true,
    });
    expect(
      opsOf("update:car_media").map((o) => [o.filters, o.payload]),
    ).toEqual([
      [[["id", MEDIA_ID]], { sort_order: 0 }],
      [[["id", "m2"]], { sort_order: 1 }],
      [[["id", "m3"]], { sort_order: 2 }],
    ]);
  });

  it("still expires the public page when a reorder fails half way", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    world({
      media: [
        { id: MEDIA_ID, sort_order: 0 },
        { id: "m2", sort_order: 1 },
      ],
      mediaRow: { id: MEDIA_ID, car_id: CAR, type: "image", url: "" },
      sortFailsFor: MEDIA_ID,
    });
    const res = await moveMedia({ mediaId: MEDIA_ID, to: 1 });
    expect(res).toMatchObject({ ok: false });
    // m2 was already moved up before the second write failed.
    expect(opsOf("update:car_media")).toHaveLength(2);
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("keeps a place outside the list inside it", async () => {
    world({
      media: [
        { id: MEDIA_ID, sort_order: 0 },
        { id: "m2", sort_order: 1 },
      ],
      mediaRow: { id: MEDIA_ID, car_id: CAR, type: "image", url: "" },
    });
    expect(await moveMedia({ mediaId: MEDIA_ID, to: -1 })).toEqual({
      ok: true,
      data: null,
    });
    expect(opsOf("update:car_media")).toEqual([]);
  });

  it("reports an unknown item and a bad place", async () => {
    world({ mediaRow: null });
    expect(await moveMedia({ mediaId: MEDIA_ID, to: -1 })).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(await moveMedia({ mediaId: MEDIA_ID, to: 0.5 })).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});
