import { useTranslations } from "next-intl";
import type { CarRow } from "@/lib/catalog/queries";

type Props = {
  car: Pick<
    CarRow,
    "glb_url" | "model_author" | "model_license" | "model_source_url"
  >;
};

/** Only http(s) links are rendered; anything else (javascript:, data:) is dropped. */
function safeHttpUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/**
 * Attribution for the 3D model. CC-BY-4.0 requires it; for the other licences
 * the author is still shown. Renders nothing for cars without a GLB.
 */
export function ModelCredit({ car }: Props) {
  const t = useTranslations("Car.modelCredit");
  if (!car.glb_url) return null;

  const source = safeHttpUrl(car.model_source_url);
  const parts = [car.model_author, car.model_license].filter(Boolean);

  return (
    <p className="text-muted-foreground text-xs">
      {t("label")}
      {parts.length > 0 ? `: ${parts.join(" · ")}` : null}
      {source ? (
        <>
          {" · "}
          <a
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {t("source")}
          </a>
        </>
      ) : null}
    </p>
  );
}
