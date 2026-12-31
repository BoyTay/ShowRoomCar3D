"use client";

import { IconTrash } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  removeConfig,
  type RemoveConfigState,
} from "@/app/[locale]/account/configs/actions";
import { Button } from "@/components/ui/button";

export function RemoveConfig({ id, what }: { id: string; what: string }) {
  const t = useTranslations("Configs");
  const [state, action, pending] = useActionState<RemoveConfigState, FormData>(
    removeConfig,
    null,
  );
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="configId" value={id} />
      {state ? (
        <span role="alert" className="text-destructive text-sm">
          {t(`errors.${state.error}`)}
        </span>
      ) : null}
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label={t("remove", { what })}
        title={t("remove", { what })}
      >
        <IconTrash aria-hidden="true" />
      </Button>
    </form>
  );
}
