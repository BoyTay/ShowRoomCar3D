"use client";

import { useTranslations } from "next-intl";
import { useStore } from "zustand";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { gate } from "@/lib/lobby/gate";

/** The two buttons of the hero, and how much of the 3D scene has arrived. */
export function HeroActions() {
  const t = useTranslations("Lobby");
  const enter = useStore(gate, (s) => s.enter);
  const waiting = useStore(gate, (s) => s.wanted);
  const percent = useStore(gate, (s) => Math.floor(s.progress * 100));
  const done = percent >= 100;
  return (
    <div className="hero-acts">
      <Button
        type="button"
        variant="gold"
        size="lg"
        className="hero-enter"
        aria-busy={waiting || undefined}
        onClick={enter}
      >
        {t("enter")}
      </Button>
      <Link
        href="/cars"
        className={buttonVariants({ variant: "scene", size: "lg" })}
      >
        {t("allCars")}
      </Link>
      <p className="hero-load">
        {done ? null : t("sceneLoading", { percent })}
      </p>
      <div
        aria-hidden="true"
        className="hero-bar"
        data-done={done || undefined}
        style={{ scale: `${percent / 100} 1` }}
      />
    </div>
  );
}
