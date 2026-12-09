import { useTranslations } from "next-intl";

// Placeholder: the profile form arrives in Task 13.
export default function ProfilePage() {
  const t = useTranslations("Account");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-6 py-12">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
    </main>
  );
}
