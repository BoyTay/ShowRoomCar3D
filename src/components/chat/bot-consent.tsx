"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Asked before the first question leaves for the language model. */
export function BotConsent({
  provider,
  onChoose,
}: {
  provider: string;
  onChoose: (yes: boolean) => void;
}) {
  const t = useTranslations("Chatbot.consent");
  return (
    <div className="m-auto flex max-w-[38ch] flex-col gap-3 overflow-y-auto p-5">
      <h3 className="text-[1.0625rem]">{t("title")}</h3>
      <p>{t("text", { provider })}</p>
      <Button
        type="button"
        className="mt-1 w-full"
        onClick={() => onChoose(true)}
      >
        {t("yes")}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => onChoose(false)}
      >
        {t("no")}
      </Button>
    </div>
  );
}
