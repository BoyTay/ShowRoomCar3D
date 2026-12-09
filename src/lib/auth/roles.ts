import type { Enums } from "@/types/database";

export type UserRole = Enums<"user_role">;

const RANK: Record<UserRole, number> = { customer: 0, staff: 1, admin: 2 };

/** True when `actual` is at least `min` in customer < staff < admin. */
export function hasRole(actual: UserRole | null, min: UserRole): boolean {
  return actual !== null && RANK[actual] >= RANK[min];
}
