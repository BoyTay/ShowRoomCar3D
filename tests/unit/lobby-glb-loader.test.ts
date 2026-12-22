import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  BoxGeometry,
  Group,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Texture,
} from "three";
import {
  ModelRegistry,
  disposeObject,
  fetchWithProgress,
  loadGlb,
  memoizeRetrying,
  progressRatio,
} from "@/components/lobby/glb-loader";

function streamResponse(
  chunks: Uint8Array[],
  headers: Record<string, string> = {},
  status = 200,
): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(c);
      controller.close();
    },
  });
  return new Response(stream, { status, headers });
}

const chunk = (n: number, fill: number) => new Uint8Array(n).fill(fill);

describe("fetchWithProgress", () => {
  it("reports progress per chunk and returns all bytes", async () => {
    const fetchImpl = vi.fn(async () =>
      streamResponse([chunk(10, 1), chunk(10, 2), chunk(10, 3)], {
        "content-length": "30",
      }),
    ) as unknown as typeof fetch;
    const onProgress = vi.fn();
    const buf = await fetchWithProgress("/x.glb", { fetchImpl, onProgress });
    expect(buf.byteLength).toBe(30);
    const u8 = new Uint8Array(buf);
    expect(u8[0]).toBe(1);
    expect(u8[10]).toBe(2);
    expect(u8[29]).toBe(3);
    expect(onProgress.mock.calls).toEqual([
      [10, 30],
      [20, 30],
      [30, 30],
    ]);
  });

  it("reports total null without content-length", async () => {
    const fetchImpl = (async () =>
      streamResponse([chunk(5, 1), chunk(5, 2)])) as unknown as typeof fetch;
    const onProgress = vi.fn();
    const buf = await fetchWithProgress("/x.glb", { fetchImpl, onProgress });
    expect(buf.byteLength).toBe(10);
    expect(onProgress).toHaveBeenLastCalledWith(10, null);
  });

  it("throws glb_http_404 for a 404", async () => {
    const fetchImpl = (async () =>
      new Response("nope", { status: 404 })) as unknown as typeof fetch;
    await expect(fetchWithProgress("/x.glb", { fetchImpl })).rejects.toThrow(
      "glb_http_404",
    );
  });

  it("rejects with AbortError when aborted mid-stream", async () => {
    const ac = new AbortController();
    const fetchImpl = (async () => {
      const stream = new ReadableStream<Uint8Array>({
        async pull(controller) {
          controller.enqueue(chunk(10, 1));
          await new Promise(() => {}); // never delivers more
        },
      });
      return new Response(stream, { headers: { "content-length": "30" } });
    }) as unknown as typeof fetch;
    const p = fetchWithProgress("/x.glb", {
      fetchImpl,
      signal: ac.signal,
      onProgress: () => ac.abort(),
    });
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });

  it("rejects with AbortError when already aborted", async () => {
    const ac = new AbortController();
    ac.abort();
    const fetchImpl = vi.fn(async () =>
      streamResponse([chunk(1, 1)]),
    ) as unknown as typeof fetch;
    await expect(
      fetchWithProgress("/x.glb", { fetchImpl, signal: ac.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("propagates a stream error", async () => {
    const fetchImpl = (async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(chunk(4, 1));
          controller.error(new Error("net_drop"));
        },
      });
      return new Response(stream);
    }) as unknown as typeof fetch;
    await expect(fetchWithProgress("/x.glb", { fetchImpl })).rejects.toThrow(
      "net_drop",
    );
  });
});

describe("loadGlb", () => {
  it("passes the buffer to parse and returns bytes", async () => {
    const scene = new Group();
    const parse = vi.fn<(buf: ArrayBuffer) => Promise<Object3D>>(
      async () => scene,
    );
    const fetchImpl = (async () =>
      streamResponse([chunk(8, 7)])) as unknown as typeof fetch;
    const res = await loadGlb("/x.glb", { fetchImpl, parse });
    expect(res.scene).toBe(scene);
    expect(res.bytes).toBe(8);
    expect(parse).toHaveBeenCalledTimes(1);
    const arg = parse.mock.calls[0]![0];
    expect(arg.byteLength).toBe(8);
    expect(new Uint8Array(arg)[0]).toBe(7);
  });

  it("does not call parse when aborted before the download completes", async () => {
    const ac = new AbortController();
    const parse = vi.fn(async () => new Group() as Object3D);
    const fetchImpl = (async () => {
      const stream = new ReadableStream<Uint8Array>({
        async pull(controller) {
          controller.enqueue(chunk(10, 1));
          await new Promise(() => {});
        },
      });
      return new Response(stream);
    }) as unknown as typeof fetch;
    const p = loadGlb("/x.glb", {
      fetchImpl,
      parse,
      signal: ac.signal,
      onProgress: () => ac.abort(),
    });
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
    expect(parse).not.toHaveBeenCalled();
  });

  it("disposes the parsed scene and throws AbortError when aborted during parse", async () => {
    const ac = new AbortController();
    const geometry = new BoxGeometry();
    const spy = vi.spyOn(geometry, "dispose");
    const scene = new Group();
    scene.add(new Mesh(geometry, new MeshStandardMaterial()));
    const parse = vi.fn(async () => {
      ac.abort();
      return scene as Object3D;
    });
    const fetchImpl = (async () =>
      streamResponse([chunk(8, 7)])) as unknown as typeof fetch;
    await expect(
      loadGlb("/x.glb", { fetchImpl, parse, signal: ac.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(parse).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  // GLTFLoader decodes embedded textures through `self` / ImageBitmap, which
  // do not exist in the node test environment (ReferenceError: self is not
  // defined). The real default parse is covered by the Task 6 lobby E2E.
  it.skip("parses the real ok.glb with the default parser", async () => {
    const file = await readFile(
      path.join(process.cwd(), "tests/fixtures/glb/ok.glb"),
    );
    const fetchImpl = (async () =>
      new Response(new Uint8Array(file), {
        headers: { "content-length": String(file.byteLength) },
      })) as unknown as typeof fetch;
    const { scene, bytes } = await loadGlb("/ok.glb", { fetchImpl });
    expect(bytes).toBe(file.byteLength);
    const names: string[] = [];
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        for (const m of [o.material].flat() as Material[]) names.push(m.name);
      }
    });
    expect(names).toContain("body_paint");
  });
});

describe("disposeObject", () => {
  it("disposes geometry, every material and every material texture", () => {
    const geometry = new BoxGeometry();
    const t1 = new Texture();
    const t2 = new Texture();
    const m1 = new MeshStandardMaterial({ map: t1 });
    const m2 = new MeshStandardMaterial({ map: t2 });
    const mesh = new Mesh(geometry, [m1, m2]);
    const root = new Group();
    root.add(mesh);
    const spies = [geometry, m1, m2, t1, t2].map((o) => vi.spyOn(o, "dispose"));
    disposeObject(root);
    for (const s of spies) expect(s).toHaveBeenCalledTimes(1);
  });
});

describe("ModelRegistry", () => {
  it("releases once and then get returns undefined", () => {
    const geometry = new BoxGeometry();
    const spy = vi.spyOn(geometry, "dispose");
    const mesh = new Mesh(geometry, new MeshStandardMaterial());
    const reg = new ModelRegistry();
    reg.set("a", mesh);
    expect(reg.get("a")).toBe(mesh);
    reg.release("a");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(reg.get("a")).toBeUndefined();
    reg.release("a");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("release of an unknown slug does not throw", () => {
    expect(() => new ModelRegistry().release("nope")).not.toThrow();
  });

  it("releaseAll disposes everything", () => {
    const g1 = new BoxGeometry();
    const g2 = new BoxGeometry();
    const s1 = vi.spyOn(g1, "dispose");
    const s2 = vi.spyOn(g2, "dispose");
    const reg = new ModelRegistry();
    reg.set("a", new Mesh(g1));
    reg.set("b", new Mesh(g2));
    reg.releaseAll();
    expect(s1).toHaveBeenCalledTimes(1);
    expect(s2).toHaveBeenCalledTimes(1);
    expect(reg.get("a")).toBeUndefined();
  });

  it("set replacing a slug disposes the previous scene", () => {
    const g1 = new BoxGeometry();
    const s1 = vi.spyOn(g1, "dispose");
    const reg = new ModelRegistry();
    reg.set("a", new Mesh(g1));
    reg.set("a", new Mesh(new BoxGeometry()));
    expect(s1).toHaveBeenCalledTimes(1);
  });
});

describe("memoizeRetrying", () => {
  it("shares one pending promise between calls", async () => {
    const factory = vi.fn(async () => 42);
    const get = memoizeRetrying(factory);
    const [a, b] = await Promise.all([get(), get()]);
    expect(a).toBe(42);
    expect(b).toBe(42);
    await get();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("forgets a rejected attempt so the next call retries", async () => {
    const factory = vi
      .fn<() => Promise<number>>()
      .mockRejectedValueOnce(new Error("chunk_load_failed"))
      .mockResolvedValueOnce(7);
    const get = memoizeRetrying(factory);
    await expect(get()).rejects.toThrow("chunk_load_failed");
    await expect(get()).resolves.toBe(7);
    await expect(get()).resolves.toBe(7);
    expect(factory).toHaveBeenCalledTimes(2);
  });
});

describe("progressRatio", () => {
  it("is loaded / total", () => {
    expect(progressRatio(25, 100)).toBe(0.25);
  });

  it("clamps to [0, 1] when loaded exceeds total", () => {
    expect(progressRatio(150, 100)).toBe(1);
    expect(progressRatio(-5, 100)).toBe(0);
  });

  it("is null when the total is unknown or not positive", () => {
    expect(progressRatio(10, null)).toBeNull();
    expect(progressRatio(10, 0)).toBeNull();
  });
});
