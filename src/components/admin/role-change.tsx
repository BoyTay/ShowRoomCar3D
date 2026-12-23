"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { setUserRoleAction } from "@/app/[locale]/admin/users/actions";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/lib/auth/roles";
import { Confirm } from "./confirm";
import { useToast } from "./toaster";

const ROLES: UserRole[] = ["customer", "staff", "admin"];

/** Picks another role for someone, with what each role may do, then asks. */
export function RoleChange({
  userId,
  name,
  role,
}: {
  userId: string;
  name: string;
  role: UserRole;
}) {
  const t = useTranslations("Admin");
  const say = useToast();
  const group = useId();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(role);
  const [pending, startTransition] = useTransition();

  function change() {
    const data = new FormData();
    data.set("userId", userId);
    data.set("role", picked);
    startTransition(async () => {
      const result = await setUserRoleAction(null, data);
      if (!result) return;
      say(
        result.ok
          ? {
              text: t("users.saved", {
                name,
                role: t(`roles.${picked}`),
              }),
            }
          : { error: true, text: t(`errors.${result.error}`) },
      );
    });
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        loading={pending}
        aria-label={t("users.changeFor", { name })}
        onClick={() => {
          setPicked(role);
          setOpen(true);
        }}
      >
        {t("users.change")}
      </Button>
      <Confirm
        open={open}
        title={t("users.changeFor", { name })}
        text={t("users.confirm")}
        action={t("users.apply", { role: t(`roles.${picked}`) })}
        disabled={picked === role}
        onClose={() => setOpen(false)}
        onConfirm={change}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{t("users.role")}</legend>
          {ROLES.map((r) => (
            <label
              key={r}
              className="has-checked:border-foreground hover:bg-muted/50 has-focus-visible:outline-ring flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <input
                type="radio"
                name={group}
                checked={picked === r}
                onChange={() => setPicked(r)}
                className="accent-foreground mt-0.5 size-4.5 outline-none"
              />
              <span>
                <span className="block font-medium">
                  {t(r === role ? "users.now" : "users.pick", {
                    role: t(`roles.${r}`),
                  })}
                </span>
                <span className="text-muted-foreground block text-sm">
                  {t(`users.may.${r}`)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </Confirm>
    </>
  );
}
