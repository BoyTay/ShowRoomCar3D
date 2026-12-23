import { IconPhotoOff } from "@tabler/icons-react";
import Image from "next/image";
import type { ReactNode } from "react";

/** A car's small photo in a list, or a mark that there is none. */
export function Thumb({
  src,
  icon,
}: {
  src: string | null;
  /** In place of the "no photo" mark. */
  icon?: ReactNode;
}) {
  const box = "h-12 w-21 shrink-0 rounded-sm bg-muted";
  return src ? (
    <Image
      src={src}
      alt=""
      width={84}
      height={48}
      unoptimized
      className={`${box} object-cover`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${box} text-muted-foreground grid place-items-center [&_svg]:size-5`}
    >
      {icon ?? <IconPhotoOff />}
    </span>
  );
}
