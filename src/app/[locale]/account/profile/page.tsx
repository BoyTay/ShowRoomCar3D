import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AvatarUpload } from "@/components/account/avatar-upload";
import { Erasure } from "@/components/account/erasure";
import { PasswordForm } from "@/components/account/password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { getCurrentUser } from "@/lib/auth/current-user";

function initialsOf(name: string | null, email: string) {
  const source = name?.trim() || email;
  return source
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

async function ProfileSections() {
  const [t, format, user] = await Promise.all([
    getTranslations("Account"),
    getFormatter(),
    getCurrentUser(),
  ]);
  // The account layout already redirected signed-out visitors.
  if (!user) return null;
  const { profile } = user;

  return (
    <>
      <section className="grid gap-4 border-t pt-8 md:grid-cols-[16rem_minmax(0,28rem)] md:gap-10">
        <h2 className="text-lg font-semibold">{t("avatar.title")}</h2>
        <AvatarUpload
          userId={user.id}
          avatarUrl={profile.avatar_url}
          initials={initialsOf(profile.full_name, user.email)}
        />
      </section>
      <section className="grid gap-4 border-t pt-8 md:grid-cols-[16rem_minmax(0,28rem)] md:gap-10">
        <h2 className="text-lg font-semibold">{t("profile.title")}</h2>
        <ProfileForm
          email={user.email}
          fullName={profile.full_name ?? ""}
          phone={profile.phone ?? ""}
          locale={profile.locale}
        />
      </section>
      <section className="grid gap-4 border-t pt-8 md:grid-cols-[16rem_minmax(0,28rem)] md:gap-10">
        <h2 className="text-lg font-semibold">{t("password.title")}</h2>
        <PasswordForm />
      </section>
      {user.role === "customer" ? (
        <section className="grid gap-4 border-t pt-8 md:grid-cols-[16rem_minmax(0,28rem)] md:gap-10">
          <h2 className="text-lg font-semibold">{t("erasure.title")}</h2>
          <Erasure
            requestedOn={
              profile.deletion_requested_at
                ? format.dateTime(new Date(profile.deletion_requested_at), {
                    dateStyle: "medium",
                  })
                : null
            }
          />
        </section>
      ) : null}
    </>
  );
}

export default async function ProfilePage() {
  const t = await getTranslations("Account");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-8 px-5 py-8 lg:px-10 lg:py-10">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <Suspense>
        <ProfileSections />
      </Suspense>
    </main>
  );
}
