import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasBooking, takenSlots } from "@/lib/bookings/queries";
import { slotDays, TEST_DRIVE_ANCHOR } from "@/lib/bookings/slots";
import { TestDriveDialog } from "./test-drive-dialog";

/** Same footprint as the button, while the session is read. */
export async function TestDrivePlaceholder() {
  const t = await getTranslations("Bookings.dialog");
  return (
    <Button type="button" variant="outline" size="lg" disabled>
      {t("button")}
    </Button>
  );
}

/** Asks for a visit to drive this car. Reads the session: render inside <Suspense>. */
export async function TestDrive({
  car,
}: {
  car: { id: string; slug: string; name: string };
}) {
  await connection();
  const [t, locale, user] = await Promise.all([
    getTranslations("Bookings.dialog"),
    getLocale(),
    getCurrentUser(),
  ]);
  const button = buttonVariants({ variant: "outline", size: "lg" });
  if (!user) {
    const prefix = locale === "vi" ? "" : `/${locale}`;
    return (
      <Link
        href={{
          pathname: "/login",
          query: { next: `${prefix}/cars/${car.slug}#${TEST_DRIVE_ANCHOR}` },
        }}
        className={button}
      >
        {t("button")}
      </Link>
    );
  }
  const [booked, taken] = await Promise.all([
    hasBooking(user.id, car.id),
    takenSlots([car.id]),
  ]);
  if (booked)
    return (
      <Link href="/account/bookings" className={button}>
        {t("mine")}
      </Link>
    );
  return (
    <TestDriveDialog
      carId={car.id}
      name={car.name}
      days={slotDays(new Date())}
      taken={taken.get(car.id) ?? []}
      phone={user.profile?.phone ?? ""}
    />
  );
}
