import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-5 py-24">
      <h1 className="text-3xl sm:text-4xl">{t("title")}</h1>
      <p className="text-muted-foreground">{t("description")}</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Link href="/cars" className={buttonVariants({ size: "lg" })}>
          {t("cars")}
        </Link>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          {t("home")}
        </Link>
      </div>
    </main>
  );
}
