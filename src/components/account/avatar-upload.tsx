"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { updateAvatar } from "@/app/[locale]/account/profile/actions";
import { FormAlert } from "@/components/auth/form-alert";
import { buttonVariants } from "@/components/ui/button";
import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  type AvatarExtension,
  avatarPath,
} from "@/lib/avatar";
import { createBrowserSupabase } from "@/lib/supabase/client";

type Status = "saved" | "tooLarge" | "badType" | "failed" | null;

/**
 * Uploads straight from the browser to Storage (RLS limits it to the user's own
 * folder), then asks the server to record the new URL on the profile.
 */
export function AvatarUpload({
  userId,
  avatarUrl,
  initials,
}: {
  userId: string;
  avatarUrl: string | null;
  initials: string;
}) {
  const t = useTranslations("Account.avatar");
  const [status, setStatus] = useState<Status>(null);
  const [pending, startTransition] = useTransition();

  function onFile(file: File) {
    const ext: AvatarExtension | undefined =
      AVATAR_TYPES[file.type as keyof typeof AVATAR_TYPES];
    if (!ext) return setStatus("badType");
    if (file.size > AVATAR_MAX_BYTES) return setStatus("tooLarge");

    startTransition(async () => {
      const { error } = await createBrowserSupabase()
        .storage.from("avatars")
        .upload(avatarPath(userId, ext), file, {
          upsert: true,
          contentType: file.type,
          cacheControl: "3600",
        });
      if (error) return setStatus("failed");
      const res = await updateAvatar(ext);
      setStatus(res.ok ? "saved" : "failed");
    });
  }

  return (
    <div className="flex items-center gap-4">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny user image from Storage
        <img
          src={avatarUrl}
          alt={t("alt")}
          width={72}
          height={72}
          className="size-18 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="bg-muted text-muted-foreground flex size-18 items-center justify-center rounded-full text-xl font-semibold"
        >
          {initials}
        </span>
      )}
      <div className="flex flex-col gap-1">
        <label
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "has-disabled:text-muted-foreground w-fit cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
          })}
        >
          {pending ? t("uploading") : t("choose")}
          <input
            type="file"
            accept={Object.keys(AVATAR_TYPES).join(",")}
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onFile(file);
            }}
          />
        </label>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
        {status ? (
          <FormAlert tone={status === "saved" ? "success" : "error"}>
            {t(status)}
          </FormAlert>
        ) : null}
      </div>
    </div>
  );
}
