import type { Metadata } from "next";
import { shareMeta } from "@/lib/share";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { InquiryForm } from "@/components/inquiries/inquiry-form";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadPublicCar } from "@/lib/catalog/load-car";

type Props = PageProps<"/[locale]/contact">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Contact" });
  const title = t("title");
  const description = t("intro");
  return { title, description, ...shareMeta({ title, description }) };
}

async function Form({ searchParams }: Pick<Props, "searchParams">) {
  const [t, user, { car: slug }] = await Promise.all([
    getTranslations("Contact"),
    getCurrentUser(),
    searchParams,
  ]);
  const detail = typeof slug === "string" ? await loadPublicCar(slug) : null;
  return (
    <InquiryForm
      car={
        detail && {
          slug: detail.car.slug,
          name: `${detail.brand.name} ${detail.model.name} ${detail.car.year}`,
        }
      }
      known={{
        name: user?.profile.full_name ?? "",
        email: user?.email ?? "",
        phone: user?.profile.phone ?? "",
      }}
    >
      <p className="text-muted-foreground text-sm">
        {t.rich("privacy", {
          link: (chunks) => (
            <Link href="/privacy" className="underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </InquiryForm>
  );
}

export default async function ContactPage({ searchParams }: Props) {
  const t = await getTranslations("Contact");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-10">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("intro")}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-112" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
