"use client";

import { IconHeart } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import { useActionState } from "react";
import {
  toggleFavorite,
  type ToggleFavoriteResult,
} from "@/app/[locale]/account/favorites/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const UNTOUCHED: ToggleFavoriteResult = { ok: true };

/**
 * Heart toggle. A plain form posting to a Server Action, so it works without JS;
 * `aria-pressed` carries the state. Must render inside <Suspense> (it reads the
 * search params) which every call site already does. Inside a card it needs
 * `relative z-10` on a wrapper to stay above the stretched card link.
 */
export function FavoriteButton({
  carId,
  favorited,
  name,
  next,
}: {
  carId: string;
  favorited: boolean;
  /** Car name, so each heart in a grid has a distinct accessible name. */
  name: string;
  /**
   * Where a signed-out visitor returns after signing in. Defaults to the
   * current page; the 3D lobby passes the open car's page, because the
   * router's URL there stays the hall's.
   */
  next?: string;
}) {
  const t = useTranslations("Favorites");
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [state, formAction, pending] = useActionState<
    ToggleFavoriteResult,
    FormData
  >(toggleFavorite, UNTOUCHED);

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="carId" value={carId} />
      {/* The state this button asks for, so a stale page cannot flip it back. */}
      <input type="hidden" name="intent" value={favorited ? "remove" : "add"} />
      {/* Where to come back to after signing in; the action validates it. */}
      <input
        type="hidden"
        name="next"
        value={next ?? (search ? `${pathname}?${search}` : pathname)}
      />
      {state.ok ? null : (
        <span
          role="alert"
          className="bg-background text-destructive rounded px-1.5 py-0.5 text-xs"
        >
          {t(
            state.error === "failed"
              ? "failed"
              : state.error === "too_fast"
                ? "tooFast"
                : "notFound",
          )}
        </span>
      )}
      <Button
        type="submit"
        variant="scene"
        size="icon"
        aria-pressed={favorited}
        aria-label={t(favorited ? "remove" : "add", { name })}
        title={t(favorited ? "remove" : "add", { name })}
        disabled={pending}
        className="aria-pressed:text-foreground aria-pressed:border-foreground/25"
      >
        <IconHeart
          aria-hidden
          className={cn(
            favorited && "fill-destructive text-destructive",
            // Only for the press that saved it, not for hearts already full.
            favorited && state !== UNTOUCHED && "animate-pop",
          )}
        />
      </Button>
    </form>
  );
}
