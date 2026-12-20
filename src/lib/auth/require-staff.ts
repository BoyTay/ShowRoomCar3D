import "server-only";
import { type CurrentUser, getCurrentUser } from "./current-user";
import { hasRole } from "./roles";

export class ForbiddenError extends Error {
  constructor() {
    super("forbidden");
    this.name = "ForbiddenError";
  }
}

/**
 * The verified current user, who must be staff or admin. Server Actions are
 * reachable directly, so every staff action calls this itself instead of
 * relying on the admin layout. Throws ForbiddenError otherwise.
 */
export async function requireStaff(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.role, "staff")) throw new ForbiddenError();
  return user;
}
