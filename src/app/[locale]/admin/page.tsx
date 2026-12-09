import { useTranslations } from "next-intl";

export default function AdminHomePage() {
  const t = useTranslations("Admin");
  return (
    <main className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">{t("nav.home")}</h1>
      <p className="text-muted-foreground">{t("home.welcome")}</p>
    </main>
  );
}
