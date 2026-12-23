import type { Material, Mesh, Object3D, Texture } from "three";

export type ProgressFn = (loaded: number, total: number | null) => void;

function abortError(signal?: AbortSignal): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error && reason.name === "AbortError") return reason;
  return new DOMException("The operation was aborted.", "AbortError");
}

/** Download a URL as an ArrayBuffer, reporting byte progress. */
export async function fetchWithProgress(
  url: string,
  opts: {
    signal?: AbortSignal;
    onProgress?: ProgressFn;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<ArrayBuffer> {
  const { signal, onProgress } = opts;
  const doFetch = opts.fetchImpl ?? fetch;
  if (signal?.aborted) throw abortError(signal);

  const res = await doFetch(url, { signal });
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`glb_http_${res.status}`);
  }
  if (!res.body) throw new Error("glb_no_body");

  const header = res.headers.get("content-length");
  const parsed = header === null ? NaN : Number(header);
  const total = Number.isFinite(parsed) && parsed > 0 ? parsed : null;

  const reader = res.body.getReader();
  const onAbort = () => {
    reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  const chunks: Uint8Array[] = [];
  let loaded = 0;
  try {
    for (;;) {
      if (signal?.aborted) throw abortError(signal);
      const { done, value } = await reader.read();
      if (signal?.aborted) throw abortError(signal);
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.(loaded, total);
    }
  } catch (err) {
    if (signal?.aborted) throw abortError(signal);
    throw err;
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }

  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out.buffer;
}

/**
 * Memoises an async factory: every call shares one pending promise. A rejected
 * attempt is forgotten, so the next call runs the factory again instead of
 * handing out the same rejection forever (a dropped chunk request, say).
 */
export function memoizeRetrying<T>(
  factory: () => Promise<T>,
): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    pending ??= factory().catch((err: unknown) => {
      pending = null;
      throw err;
    });
    return pending;
  };
}

/** Shared GLTFLoader with Meshopt, created lazily on first parse. */
const getDefaultLoader = memoizeRetrying(async () => {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
  ]);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
});

/**
 * Share of a download done, for progress bars: clamped to [0, 1] because a
 * compressed response can deliver more bytes than its content-length. Null
 * when the total is unknown.
 */
export function progressRatio(
  loaded: number,
  total: number | null,
): number | null {
  if (total === null || !(total > 0)) return null;
  return Math.min(1, Math.max(0, loaded / total));
}

async function defaultParse(buf: ArrayBuffer): Promise<Object3D> {
  const loader = await getDefaultLoader();
  const gltf = await loader.parseAsync(buf, "");
  gltf.scene.traverse((o) => {
    o.castShadow = false;
  });
  return gltf.scene;
}

export async function loadGlb(
  url: string,
  opts: {
    signal?: AbortSignal;
    onProgress?: ProgressFn;
    parse?: (buf: ArrayBuffer) => Promise<Object3D>;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<{ scene: Object3D; bytes: number }> {
  const { signal, onProgress, fetchImpl } = opts;
  const buf = await fetchWithProgress(url, { signal, onProgress, fetchImpl });
  if (signal?.aborted) throw abortError(signal);
  const scene = await (opts.parse ?? defaultParse)(buf);
  // Aborted while parsing: nobody will take the scene, so free its GPU-bound
  // resources here instead of handing it back.
  if (signal?.aborted) {
    disposeObject(scene);
    throw abortError(signal);
  }
  return { scene, bytes: buf.byteLength };
}

/**
 * Dispose geometry, every material and every texture held by a material, but
 * not what it mirrors: that belongs to the hall and is shared by all cars.
 */
export function disposeObject(root: Object3D): void {
  const done = new Set<{ dispose(): void }>();
  const once = (res: { dispose(): void }) => {
    if (done.has(res)) return;
    done.add(res);
    res.dispose();
  };
  root.traverse((node) => {
    const mesh = node as Partial<Mesh>;
    if (mesh.geometry) once(mesh.geometry);
    if (mesh.material) {
      const mats: Material[] = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const mat of mats) {
        for (const [key, value] of Object.entries(mat)) {
          if (key !== "envMap" && (value as Texture | null)?.isTexture)
            once(value as Texture);
        }
        once(mat);
      }
    }
  });
}

export class ModelRegistry {
  private models = new Map<string, Object3D>();

  get(slug: string): Object3D | undefined {
    return this.models.get(slug);
  }

  set(slug: string, scene: Object3D): void {
    const prev = this.models.get(slug);
    if (prev && prev !== scene) disposeObject(prev);
    this.models.set(slug, scene);
  }

  release(slug: string): void {
    const scene = this.models.get(slug);
    if (!scene) return;
    this.models.delete(slug);
    disposeObject(scene);
  }

  releaseAll(): void {
    for (const slug of [...this.models.keys()]) this.release(slug);
  }
}
