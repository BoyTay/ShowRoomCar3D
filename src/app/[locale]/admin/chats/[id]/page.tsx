import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { StaffThread } from "@/components/admin/chat";
import { BackLink } from "@/components/admin/parts";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { readChat } from "@/lib/chat/queries";

async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const [user, t, { id }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminChats"),
    params,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const chat = z.uuid().safeParse(id).success ? await readChat(id) : null;
  if (!chat) notFound();
  const { full_name, email, phone } = chat.customer;
  const contact =
    "inline-flex min-h-11 items-center break-all underline underline-offset-4 lg:min-h-0";
  return (
    <>
      <div>
        <h1 className="text-[1.75rem] leading-tight break-words">
          {full_name || email}
        </h1>
        <p className="mt-1 flex flex-wrap gap-x-4 text-[0.9375rem]">
          <a href={`mailto:${encodeURIComponent(email)}`} className={contact}>
            {email}
          </a>
          {phone ? (
            <a href={`tel:${phone}`} className={contact}>
              {phone}
            </a>
          ) : null}
        </p>
        <p className="text-muted-foreground mt-1">
          {t(`status.${chat.status === "closed" ? "closed" : "open"}`)}
        </p>
      </div>
      <StaffThread
        key={chat.id}
        conversation={chat.id}
        initial={chat.messages}
      />
    </>
  );
}

export default async function AdminChatPage({
  params,
}: PageProps<"/[locale]/admin/chats/[id]">) {
  const t = await getTranslations("AdminChats");
  return (
    <main className="flex max-w-3xl flex-col gap-4">
      <BackLink href="/admin/chats">{t("back")}</BackLink>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Chat params={params} />
      </Suspense>
    </main>
  );
}
