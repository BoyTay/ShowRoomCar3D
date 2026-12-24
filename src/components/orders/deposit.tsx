import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { DepositDialog } from "@/components/orders/deposit-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatMoney } from "@/lib/money";
import { getDepositSettings, getMyPendingOrder } from "@/lib/orders/queries";
import { DEPOSIT_ANCHOR, depositOf } from "@/lib/orders/state";
import { paymentProvider } from "@/lib/payments";

/** Same footprint as the button, while the session is read and while deposits are closed. */
export async function DepositClosed() {
  const t = await getTranslations("Car.deposit");
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled
      className="flex-1"
    >
      {t("button")}
    </Button>
  );
}

/** The deposit button of a car that is free. Reads the session: render inside <Suspense>. */
export async function Deposit({
  car,
}: {
  car: { id: string; slug: string; name: string; price: number };
}) {
  // The gateway's keys are read when asked, not when the page was built.
  await connection();
  const [t, locale, user, { rate, holdMinutes }] = await Promise.all([
    getTranslations("Car.deposit"),
    getLocale().then((l) => l as Locale),
    getCurrentUser(),
    getDepositSettings(),
  ]);
  if (!paymentProvider()) return <DepositClosed />;
  if (!user) {
    const prefix = locale === "vi" ? "" : `/${locale}`;
    return (
      <Link
        href={{
          pathname: "/login",
          query: { next: `${prefix}/cars/${car.slug}#${DEPOSIT_ANCHOR}` },
        }}
        className={buttonVariants({
          variant: "outline",
          size: "lg",
          className: "flex-1",
        })}
      >
        {t("button")}
      </Link>
    );
  }
  const deposit = depositOf(car.price, rate);
  return (
    <DepositDialog
      carId={car.id}
      name={car.name}
      price={formatMoney(car.price, "VND", locale)}
      deposit={formatMoney(deposit, "VND", locale)}
      percent={new Intl.NumberFormat(locale, {
        style: "percent",
        maximumFractionDigits: 2,
      }).format(rate)}
      holdMinutes={holdMinutes}
    />
  );
}

/** One line under the button: the terms in short, or that deposits are not open. */
export async function DepositNote() {
  await connection();
  const [t, locale, { rate }] = await Promise.all([
    getTranslations("Car.deposit"),
    getLocale(),
    getDepositSettings(),
  ]);
  if (!paymentProvider()) return t("soon");
  return t.rich("note", {
    percent: new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(rate),
    terms: (chunks) => (
      <Link
        href="/deposit-terms"
        className="text-foreground whitespace-nowrap underline underline-offset-4"
      >
        {chunks}
      </Link>
    ),
  });
}

/** On a car the visitor is holding: the way back to paying for it. */
export async function MyHold({ carId }: { carId: string }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const orderId = await getMyPendingOrder(user.id, carId);
  if (!orderId) return null;
  const t = await getTranslations("Car.deposit");
  return (
    <Link
      href={`/account/orders/${orderId}`}
      className={buttonVariants({
        variant: "outline",
        size: "lg",
        className: "flex-1",
      })}
    >
      {t("continue")}
    </Link>
  );
}
