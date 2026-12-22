"use client";

import { useThree } from "@react-three/fiber";
import { useImperativeHandle, type Ref } from "react";

/** Takes the picture now on screen. */
export type Shutter = (caption: {
  title: string;
  note: string;
}) => Promise<Blob>;

/** Longest side of a photo, in pixels, unless the screen is sharper still. */
const PHOTO_SIZE = 2560;

/**
 * Lets the page take a photo of the scene: drawn once more at photo size,
 * without the page's buttons, with the car's name in the corner.
 */
export function PhotoShutter({ ref }: { ref: Ref<Shutter> }) {
  const get = useThree((s) => s.get);

  useImperativeHandle(
    ref,
    () => async (caption) => {
      const { gl, scene, camera, size } = get();
      const ratio = gl.getPixelRatio();
      const photo = document.createElement("canvas");
      const context = photo.getContext("2d");
      if (!context) throw new Error("no 2D canvas");
      try {
        gl.setPixelRatio(
          Math.max(ratio, PHOTO_SIZE / Math.max(size.width, size.height)),
        );
        gl.render(scene, camera);
        photo.width = gl.domElement.width;
        photo.height = gl.domElement.height;
        // In the same task as the drawing, or the WebGL canvas reads empty.
        context.drawImage(gl.domElement, 0, 0);
      } finally {
        gl.setPixelRatio(ratio);
        gl.render(scene, camera);
      }

      const { width, height } = photo;
      const unit = Math.min(width, height) / 100;
      const shade = context.createLinearGradient(0, height, 0, height * 0.78);
      shade.addColorStop(0, "rgb(0 0 0 / 0.55)");
      shade.addColorStop(1, "rgb(0 0 0 / 0)");
      context.fillStyle = shade;
      context.fillRect(0, 0, width, height);
      const { fontFamily } = getComputedStyle(document.body);
      context.fillStyle = "#fff";
      context.font = `600 ${4 * unit}px ${fontFamily}`;
      context.fillText(caption.title, 4 * unit, height - 7.5 * unit);
      context.font = `400 ${2.2 * unit}px ${fontFamily}`;
      context.fillText(caption.note, 4 * unit, height - 4 * unit);

      return new Promise((resolve, reject) =>
        photo.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error("photo not encoded")),
          "image/jpeg",
          0.92,
        ),
      );
    },
    [get],
  );

  return null;
}
