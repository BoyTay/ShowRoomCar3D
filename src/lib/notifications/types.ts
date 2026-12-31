/** What the database tells a customer (written by its own functions). */
const ORDER_TYPES = [
  "deposit_paid",
  "order_cancelled",
  "deposit_refunded",
] as const;
const BOOKING_TYPES = [
  "booking_confirmed",
  "booking_moved",
  "booking_rejected",
] as const;

/** The list and the bell's number both leave out any other type. */
export const NOTIFICATION_TYPES = [...ORDER_TYPES, ...BOOKING_TYPES] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Which order or visit a notification is about; null for anything else. */
export function notificationSubject(
  type: string,
  payload: unknown,
):
  | { kind: "order"; type: (typeof ORDER_TYPES)[number]; id: string }
  | { kind: "booking"; type: (typeof BOOKING_TYPES)[number]; id: string }
  | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { order_id, booking_id } = payload as Record<string, unknown>;
  const order = ORDER_TYPES.find((known) => known === type);
  if (order && typeof order_id === "string")
    return { kind: "order", type: order, id: order_id };
  const booking = BOOKING_TYPES.find((known) => known === type);
  if (booking && typeof booking_id === "string")
    return { kind: "booking", type: booking, id: booking_id };
  return null;
}
