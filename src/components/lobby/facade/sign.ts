import { AdditiveBlending, Color, MeshBasicMaterial, type Group } from "three";
import { drawn, pane, type Boxes } from "./kit";
import type { Materials } from "./materials";

const W = 1664;
const H = 384;
const NAME = "HIẾU PHAN";
/** The letters are stacked in this many layers, which gives them real depth. */
const LAYERS = 9;

/** The heading face, from the variables next/font sets on <html>. */
function signFont(): string {
  const root = getComputedStyle(document.documentElement);
  const faces = ["--font-wide", "--font-wide-vietnamese"]
    .map((name) => root.getPropertyValue(name).trim())
    .filter(Boolean);
  return `600 170px ${[...faces, "sans-serif"].join(", ")}`;
}

/** The HP mark (same shape as hp-mark.tsx) and the name, white on nothing. */
function drawSign(c: CanvasRenderingContext2D) {
  c.clearRect(0, 0, W, H);
  c.fillStyle = c.strokeStyle = "#fff";
  c.save();
  c.translate(70, 66);
  c.fill(new Path2D("M0 0h38v122h80V0h38v250h-38v-90H38v90H0z"));
  c.lineWidth = 38;
  c.stroke(new Path2D("M137 19h59a61.5 61.5 0 0 1 0 123h-59"));
  c.restore();
  c.font = signFont();
  c.fillText(NAME, 412, 256, W - 472);
}

/** A blurred copy of `image`. By its shadow: Safari has no canvas filters. */
export function blurred(
  c: CanvasRenderingContext2D,
  image: CanvasImageSource,
  blur: number,
  color = "#fff",
) {
  const { width, height } = c.canvas;
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur * 2;
  c.shadowOffsetX = width * 2;
  c.drawImage(image, -width * 2, 0, width, height);
  c.restore();
}

/** The showroom's own name over the entrance, and again behind the desk. */
export function addSigns(
  parent: Group,
  boxes: Boxes,
  { metal, led }: Materials,
  depth: number,
  top: number,
  onRedraw: () => void,
) {
  const sign = drawn(W, H, drawSign);
  const halo = drawn(W, H, () => {});
  const glow = () => {
    const c = halo.image.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, W, H);
    blurred(c, sign.image, 26);
    c.globalAlpha = 0.8;
    blurred(c, sign.image, 9);
    c.globalAlpha = 1;
    halo.needsUpdate = true;
  };
  glow();
  // The heading face may still be loading.
  void document.fonts?.load(signFont(), NAME).then(() => {
    const c = sign.image.getContext("2d");
    if (!c) return;
    drawSign(c);
    sign.needsUpdate = true;
    glow();
    onRedraw();
  });

  // Behind the desk.
  boxes.add([6.7, 1.75, 0.12], [0, 2.62, -depth + 0.16], metal);
  for (const y of [1.73, 3.51])
    boxes.add([6.7, 0.035, 0.05], [0, y, -depth + 0.24], led);
  pane(
    parent,
    [6.3, 1.454],
    [0, 2.62, -depth + 0.24],
    new MeshBasicMaterial({
      map: sign,
      transparent: true,
      depthWrite: false,
      color: new Color(0xffe9c4).multiplyScalar(1.5),
    }),
  );

  // Over the entrance: a dark board, a warm glow on it, letters in front.
  const y = top + 0.86;
  const z = 2.38;
  boxes.add([10.2, 2.05, 0.32], [0, y, 2.22], metal);
  for (const edge of [-1, 1]) {
    boxes.add([10.24, 0.035, 0.035], [0, y + edge * 1.03, z + 0.02], led);
    boxes.add([0.035, 2.05, 0.035], [edge * 5.12, y, z + 0.02], led);
  }
  const size: [number, number] = [8.1, (8.1 * H) / W];
  pane(
    parent,
    size,
    [0, y, z + 0.012],
    new MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      color: new Color(0xffa63c).multiplyScalar(1.5),
    }),
  );
  for (let i = 0; i < LAYERS; i++) {
    const face = i === LAYERS - 1;
    const color = face
      ? new Color(0xfff4e2).multiplyScalar(1.25)
      : new Color(0x9a6a33).multiplyScalar(0.35 + i * 0.07);
    pane(
      parent,
      size,
      [0, y, z + 0.1 + i * 0.022],
      new MeshBasicMaterial({ map: sign, alphaTest: 0.5, color }),
    );
  }
}
