"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import { useActionState } from "react";
import {
  toggleFavorite,
  type ToggleFavoriteResult,
} from "@/app/[locale]/account/favorites/actions";
import { Button } from "@/components/ui/button";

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
  onToggled,
}: {
  carId: string;
  favorited: boolean;
  /** Car name, so each heart in a grid has a distinct accessible name. */
  name: string;
  /**
   * For a page that must not be refreshed (the 3D lobby, whose URL is the
   * car's page): the action skips its refresh and this gets the new state.
   */
  onToggled?: (favorited: boolean) => void;
}) {
  const t = useTranslations("Favorites");
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [state, formAction, pending] = useActionState<
    ToggleFavoriteResult,
    FormData
  >(
    onToggled
      ? async (prev, formData) => {
          const result = await toggleFavorite(prev, formData);
          if (result.ok) onToggled(formData.get("intent") === "add");
          return result;
        }
      : toggleFavorite,
    { ok: true },
  );

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="carId" value={carId} />
      {/* The state this button asks for, so a stale page cannot flip it back. */}
      <input type="hidden" name="intent" value={favorited ? "remove" : "add"} />
      {onToggled ? <input type="hidden" name="refresh" value="0" /> : null}
      {/* Where to come back to after signing in; the action validates it. */}
      <input
        type="hidden"
        name="next"
        value={search ? `${pathname}?${search}` : pathname}
      />
      {state.ok ? null : (
        <span
          role="alert"
          className="bg-background text-destructive rounded px-1.5 py-0.5 text-xs"
        >
          {t(state.error === "failed" ? "failed" : "notFound")}
        </span>
      )}
      <Button
        type="submit"
        variant="outline"
        size="icon"
        aria-pressed={favorited}
        aria-label={t(favorited ? "remove" : "add", { name })}
        title={t(favorited ? "remove" : "add", { name })}
        disabled={pending}
        className="bg-background/90 rounded-full"
      >
        <Heart
          aria-hidden
          className={
            favorited ? "fill-destructive text-destructive" : undefined
          }
        />
      </Button>
    </form>
  );
}
