import type { Database } from "@/types/database";

export type CarStatus = Database["public"]["Enums"]["car_status"];

/** A car can take a deposit only while it is published and still available. */
export function canDeposit(car: {
  status: CarStatus;
  is_published: boolean;
}): boolean {
  return car.is_published && car.status === "available";
}

/** Badge shown on cards; available cars carry none. */
export function statusBadge(
  status: CarStatus,
): "holding" | "reserved" | "sold" | null {
  return status === "available" ? null : status;
}
