"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * An image that is asked for when the visitor comes close to it. The browser's
 * own lazy loading starts thousands of pixels early, which on a phone line
 * takes the place of what is on the screen. The parent sets the size.
 */
export function NearImage({ alt, ...props }: ImageProps) {
  const place = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!place.current) return;
    const watcher = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && setNear(true),
      { rootMargin: "600px" },
    );
    watcher.observe(place.current);
    return () => watcher.disconnect();
  }, []);
  return (
    <span ref={place} className="absolute inset-0">
      {near ? <Image alt={alt} {...props} /> : null}
    </span>
  );
}
