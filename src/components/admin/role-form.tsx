"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  type RoleFormState,
  setUserRoleAction,
} from "@/app/[locale]/admin/users/actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { UserRole } from "@/lib/auth/roles";

const ROLES: UserRole[] = ["customer", "staff", "admin"];

export function RoleForm({
  userId,
  email,
  role,
  disabled,
}: {
  userId: string;
  email: string;
  role: UserRole;
  disabled: boolean;
}) {
  const t = useTranslations("Admin");
  const [state, action, pending] = useActionState<RoleFormState, FormData>(
    setUserRoleAction,
    null,
  );

  return (
    <form
      action={action}
      // A role change is sensitive: ask before sending it.
      onSubmit={(e) => {
        const next = new FormData(e.currentTarget).get("role") as UserRole;
        if (next === role) return e.preventDefault();
        if (
          !window.confirm(
            t("users.confirm", { email, role: t(`roles.${next}`) }),
          )
        )
          e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <Select
        // Remount when the saved role comes back from the server.
        key={role}
        name="role"
        defaultValue={role}
        disabled={disabled || pending}
        aria-label={t("users.change")}
        className="w-auto lg:h-9"
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {t(`roles.${r}`)}
          </option>
        ))}
      </Select>
      <Button type="submit" size="sm" disabled={disabled} loading={pending}>
        {t("users.save")}
      </Button>
      {state ? (
        <span
          role={state.ok ? "status" : "alert"}
          className={
            state.ok ? "text-success text-xs" : "text-destructive text-xs"
          }
        >
          {state.ok ? t("users.saved") : t(`errors.${state.error}`)}
        </span>
      ) : null}
    </form>
  );
}
