import {
  IconBadgeTm,
  IconCalendarEvent,
  IconCar,
  IconComponents,
  IconHome,
  IconLayoutGrid,
  IconMessageCircle,
  IconMessages,
  IconPlus,
  IconReceipt2,
  IconStack2,
  IconUsers,
} from "@tabler/icons-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CarSearch } from "@/components/admin/car-search";
import { type NavGroup, SideNav } from "@/components/admin/side-nav";
import { Toaster } from "@/components/admin/toaster";
import { UserButton } from "@/components/settings";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { MENU_COOKIE } from "@/lib/admin/menu";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";

// 404 rather than 403: customers should not learn that an admin area exists.
async function AdminGate({ children }: { children: React.ReactNode }) {
  const [user, t, tCars, messages, jar] = await Promise.all([
    getCurrentUser(),
    getTranslations("Admin"),
    getTranslations("AdminCars"),
    getMessages(),
    cookies(),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const isAdmin = hasRole(user.role, "admin");

  const groups: NavGroup[] = [
    { items: [{ href: "/admin", label: t("nav.home"), icon: <IconHome /> }] },
    {
      label: t("nav.sales"),
      items: [
        {
          href: "/admin/orders",
          label: t("nav.orders"),
          icon: <IconReceipt2 />,
        },
        {
          href: "/admin/bookings",
          label: t("nav.bookings"),
          icon: <IconCalendarEvent />,
        },
        {
          href: "/admin/inquiries",
          label: t("nav.inquiries"),
          icon: <IconMessageCircle />,
        },
        {
          href: "/admin/chats",
          label: t("nav.chats"),
          icon: <IconMessages />,
        },
      ],
    },
    {
      label: t("nav.stock"),
      items: [
        { href: "/admin/cars", label: t("nav.cars"), icon: <IconCar /> },
        {
          href: "/admin/hall",
          label: t("nav.hall"),
          icon: <IconLayoutGrid />,
        },
        { href: "/admin/models", label: t("nav.models"), icon: <IconStack2 /> },
        {
          href: "/admin/brands",
          label: t("nav.brands"),
          icon: <IconBadgeTm />,
        },
      ],
    },
    {
      label: t("nav.system"),
      items: [
        ...(isAdmin
          ? [
              {
                href: "/admin/users",
                label: t("nav.users"),
                icon: <IconUsers />,
              },
            ]
          : []),
        {
          href: "/admin/components",
          label: t("nav.components"),
          icon: <IconComponents />,
        },
      ],
    },
  ];

  return (
    // globals.css hides the site's header and footer while this is shown. The
    // bar takes the header's place, height included.
    <div
      data-area="admin"
      className="light bg-background text-foreground grid flex-1 grid-cols-[minmax(0,1fr)] content-start [--header-height:4rem] has-data-savebar:[--savebar:4.25rem] lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:content-stretch lg:has-data-slim:grid-cols-[4.5rem_minmax(0,1fr)]"
    >
      <NextIntlClientProvider messages={messages}>
        <SideNav
          groups={groups}
          slim={jar.get(MENU_COOKIE)?.value === "slim"}
        />
        <Toaster>
          <div className="flex min-w-0 flex-col overflow-x-clip">
            <div className="bg-background sticky top-0 z-30 flex h-(--header-height) items-center gap-2 border-b px-4 [view-transition-name:admin-bar] sm:gap-3 lg:px-9">
              <CarSearch />
              <Link
                href="/admin/cars/new"
                aria-label={tCars("list.add")}
                className={buttonVariants({
                  className: "ml-auto max-sm:w-11 max-sm:px-0",
                })}
              >
                <IconPlus aria-hidden="true" />
                <span className="max-sm:hidden">{tCars("list.add")}</span>
              </Link>
              <UserButton />
            </div>
            <div className="flex w-full max-w-[80rem] flex-1 flex-col px-4 pt-6 pb-24 has-data-savebar:pb-0 lg:px-9">
              {children}
            </div>
          </div>
        </Toaster>
      </NextIntlClientProvider>
    </div>
  );
}

export default function AdminLayout({
  children,
}: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
