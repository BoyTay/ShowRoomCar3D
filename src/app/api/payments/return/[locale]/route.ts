import { hasLocale } from "next-intl";
import { connection, NextResponse } from "next/server";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { reconcileOrder } from "@/lib/orders/settle";
import { clientIp } from "@/lib/client-ip";
import { paymentProvider } from "@/lib/payments";
import { absoluteUrl } from "@/lib/site-url";
import { createAdminSupabase } from "@/lib/supabase/admin";

/**
 * Where the gateway sends the customer back. What the address says is never
 * recorded: the gateway's own message does that, or the answer we ask it for
 * here when that message has not come. Then on to the order's page.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/payments/return/[locale]">,
) {
  await connection();
  const { locale: wanted } = await params;
  const locale = hasLocale(routing.locales, wanted)
    ? wanted
    : routing.defaultLocale;
  const to = (href: string) =>
    NextResponse.redirect(absoluteUrl(getPathname({ href, locale })), 303);

  const outcome = paymentProvider()?.verify(new URL(request.url).searchParams);
  if (!outcome) return to("/account/orders");
  const { data } = await createAdminSupabase()
    .from("payments")
    .select("order_id")
    .eq("transaction_ref", outcome.ref)
    .maybeSingle();
  if (!data) return to("/account/orders");
  try {
    await reconcileOrder(data.order_id, clientIp(request.headers));
  } catch (error) {
    // The order's page asks again.
    console.error("payment lookup failed", error);
  }
  return to(
    `/account/orders/${data.order_id}${outcome.success ? "?returned=1" : ""}`,
  );
}
