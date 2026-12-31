import type { Metadata } from "next";

export const SHARE_SIZE = { width: 1200, height: 630 } as const;

/** The hall; for every page that has no picture of its own. */
const HALL = "/share.jpg";

/**
 * What Facebook, Zalo and the like show for a link. A page's `openGraph`
 * replaces the layout's as a whole, so all of it is made here.
 */
export const shareMeta = ({
  title,
  description,
  image = HALL,
}: {
  title?: string;
  description?: string;
  image?: string;
} = {}): Pick<Metadata, "openGraph" | "twitter"> => ({
  openGraph: {
    type: "website",
    siteName: "Hiếu Phan",
    title,
    description,
    images: [{ url: image, ...SHARE_SIZE, type: "image/jpeg" }],
  },
  twitter: { card: "summary_large_image" },
});

/**
 * A published car's picture (app/og). The extension keeps the proxy away; the
 * version makes the apps fetch it again after the car was edited.
 */
export const carShareImage = (
  locale: string,
  car: { slug: string; updated_at: string },
) => `/og/${locale}/${car.slug}.jpg?v=${Date.parse(car.updated_at)}`;
