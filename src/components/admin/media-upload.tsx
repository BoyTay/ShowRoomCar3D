"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { UploadField } from "./upload-field";

const KINDS = ["cover", "image", "panorama", "video"] as const;
const PHOTO = "image/jpeg,image/webp,.jpg,.jpeg,.webp";

/**
 * One upload form at a time, by what is being added. The others stay in the
 * page, so an upload goes on while another kind is looked at.
 */
export function MediaUpload({
  carId,
  hasCover,
}: {
  carId: string;
  hasCover: boolean;
}) {
  const t = useTranslations("AdminCars.upload");
  const [kind, setKind] = useState<(typeof KINDS)[number]>(
    hasCover ? "image" : "cover",
  );
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <Segmented
        label={t("add")}
        value={kind}
        options={KINDS.map((value) => ({ value, label: t(`short.${value}`) }))}
        onChange={setKind}
      />
      {KINDS.map((k) => (
        <div key={k} hidden={k !== kind}>
          <UploadField
            carId={carId}
            kind={k}
            accept={k === "video" ? "video/mp4,.mp4" : PHOTO}
          />
        </div>
      ))}
    </div>
  );
}
