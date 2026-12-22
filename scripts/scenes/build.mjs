/**
 * Turns Poly Haven HDRIs (CC0) into the 3D room's photo sceneries. Per scene:
 *   public/scenes/<scene>.hdr   512 x 256, lights the car and shows in its paint
 *   public/scenes/<scene>.webp  4096 x 2048, the surroundings, tone mapped here
 * Together at most 1.5 MB, downloaded only when a visitor picks the scene.
 *
 *   npm run scenes:build      (sources in Models/scenes, git-ignored)
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { FloatType } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

const SOURCES = "Models/scenes";
const OUT = "public/scenes";
const MAX_BYTES = 1.5 * 1024 * 1024;
const LIGHT_WIDTH = 512;

/** `exposure` brings each photo to the brightness the car's materials expect. */
const SCENES = [
  { name: "parking", source: "rooftop_night_4k.hdr", exposure: 0.7 },
  { name: "sunset", source: "pink_sunrise_4k.hdr", exposure: 1.2 },
];

/** three's ACESFilmicToneMapping, so photo and car look shot together. */
function aces(r, g, b) {
  const s = 1 / 0.6;
  [r, g, b] = [r * s, g * s, b * s];
  const fit = (v) =>
    (v * (v + 0.0245786) - 0.000090537) /
    (v * (0.983729 * v + 0.432951) + 0.238081);
  const x = fit(0.59719 * r + 0.35458 * g + 0.04823 * b);
  const y = fit(0.076 * r + 0.90834 * g + 0.01566 * b);
  const z = fit(0.0284 * r + 0.13383 * g + 0.83777 * b);
  return [
    1.60475 * x - 0.53108 * y - 0.07367 * z,
    -0.10208 * x + 1.10813 * y - 0.00605 * z,
    -0.00327 * x - 0.07276 * y + 1.07602 * z,
  ];
}

const srgb = (v) => {
  const c = Math.min(1, Math.max(0, v));
  return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
};

/** Averages blocks of pixels, so the lamps and the sun keep their energy. */
function shrink({ data, width, height }, factor) {
  const w = width / factor;
  const h = height / factor;
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const to = (Math.floor(y / factor) * w + Math.floor(x / factor)) * 3;
      const from = (y * width + x) * 4;
      for (let c = 0; c < 3; c++)
        out[to + c] += data[from + c] / (factor * factor);
    }
  return { data: out, width: w, height: h };
}

/** Radiance .hdr with plain (not run-length encoded) pixels. */
function encodeHdr({ data, width, height }) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const rgb = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
    const max = Math.max(...rgb);
    if (max < 1e-32) continue;
    const exponent = Math.floor(Math.log2(max)) + 1;
    const scale = 256 / 2 ** exponent;
    for (let c = 0; c < 3; c++)
      pixels[i * 4 + c] = Math.min(255, Math.floor(rgb[c] * scale));
    pixels[i * 4 + 3] = exponent + 128;
  }
  const header = `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`;
  return Buffer.concat([Buffer.from(header, "ascii"), pixels]);
}

for (const { name, source, exposure } of SCENES) {
  const file = await readFile(path.join(SOURCES, source));
  const photo = new HDRLoader()
    .setDataType(FloatType)
    .parse(new Uint8Array(file).buffer);
  const { data, width, height } = photo;

  let sum = 0;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] *= exposure;
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mapped = aces(r, g, b);
    for (let c = 0; c < 3; c++) rgb[i * 3 + c] = srgb(mapped[c]);
  }

  const light = path.join(OUT, `${name}.hdr`);
  const backdrop = path.join(OUT, `${name}.webp`);
  await writeFile(light, encodeHdr(shrink(photo, width / LIGHT_WIDTH)));
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .webp({ quality: 84 })
    .toFile(backdrop);

  const sizes = [(await stat(light)).size, (await stat(backdrop)).size];
  const total = sizes[0] + sizes[1];
  console.log(
    `${name}: ${sizes.map((s) => `${(s / 1024).toFixed(0)} KB`).join(" + ")}, mean light ${(sum / (width * height)).toFixed(3)}`,
  );
  if (total > MAX_BYTES) {
    console.error(`${name}: over ${MAX_BYTES} bytes`);
    process.exitCode = 1;
  }
}
