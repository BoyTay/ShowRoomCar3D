import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { routing } from "@/i18n/routing";
import { storageUrl } from "@/lib/assets";
import { cardFacts } from "@/lib/catalog/card-facts";
import { loadPublicCar } from "@/lib/catalog/load-car";
import type { CarDetail } from "@/lib/catalog/queries";
import { SHARE_SIZE } from "@/lib/share";

const { width, height } = SHARE_SIZE;

// The headings' face (app/fonts-archivo); this renderer does not read woff2.
const font = (file: string) =>
  readFile(path.join(process.cwd(), "src/assets/share", file));

/** The car's main photo, or null: the picture then has a plain ground. */
async function readPhoto({ media }: CarDetail): Promise<Buffer | null> {
  const photo = media.find((m) => m.type === "image");
  if (!photo) return null;
  try {
    const own = storageUrl("car-media", "");
    // Only from our own storage, whatever address the row holds.
    const url = photo.url.startsWith(own)
      ? photo.url
      : storageUrl("car-media", photo.url);
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`photo answered ${response.status}`);
    return await sharp(Buffer.from(await response.arrayBuffer()))
      .resize(width, height, { fit: "cover" })
      .toBuffer();
  } catch (error) {
    console.error("share picture: photo failed", error);
    return null;
  }
}

/**
 * The picture apps show for a link to a car: its photo with the name on it. No
 * price: the apps keep the picture for weeks. A JPEG, because several of them
 * ignore pictures over some hundred kilobytes.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/og/[locale]/[file]">,
) {
  const { locale, file } = await params;
  const slug = /^(.+)\.jpg$/.exec(file)?.[1];
  const detail =
    slug && hasLocale(routing.locales, locale)
      ? await loadPublicCar(slug)
      : null;
  if (!detail || !hasLocale(routing.locales, locale))
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  const { car, brand, model, specs } = detail;
  const [t, tMeta, photo, latin, vietnamese] = await Promise.all([
    getTranslations({ locale, namespace: "Cars.facts" }),
    getTranslations({ locale, namespace: "Metadata" }),
    readPhoto(detail),
    font("wide-latin.ttf"),
    font("wide-vietnamese.ttf"),
  ]);
  const facts = cardFacts(t, {
    horsepower: specs?.horsepower,
    accel: specs?.accel_0_100,
  });

  const words = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "44px 56px",
        color: "#fff",
        fontFamily: "Latin, Vietnamese",
        backgroundImage:
          "linear-gradient(to bottom, rgba(11,12,17,0.72), rgba(11,12,17,0) 28%, rgba(11,12,17,0) 50%, rgba(11,12,17,0.92))",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", fontSize: 32 }}>
        <svg width="44" height="40" viewBox="0 0 277 250">
          <path d="M0 0h38v122h80V0h38v250h-38v-90H38v90H0z" fill="#fff" />
          <path
            d="M137 19h59a61.5 61.5 0 0 1 0 123h-59"
            fill="none"
            stroke="#fff"
            strokeWidth="38"
          />
        </svg>
        <span style={{ marginLeft: 16 }}>{tMeta("name")}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 58, lineHeight: 1.12 }}>
          {`${brand.name} ${model.name} ${car.year}`}
        </span>
        {facts.length > 0 ? (
          <span style={{ marginTop: 12, fontSize: 30, color: "#e9cf9a" }}>
            {facts.join(", ")}
          </span>
        ) : null}
      </div>
    </div>,
    {
      width,
      height,
      fonts: [
        { name: "Latin", data: latin, weight: 600, style: "normal" },
        { name: "Vietnamese", data: vietnamese, weight: 600, style: "normal" },
      ],
    },
  );

  const ground = photo
    ? sharp(photo)
    : sharp({ create: { width, height, channels: 3, background: "#24262d" } });
  const picture = await ground
    .composite([{ input: Buffer.from(await words.arrayBuffer()) }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(picture), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=3600",
      "CDN-Cache-Control": "max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
