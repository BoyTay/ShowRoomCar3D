import { getCurrentUser } from "@/lib/auth/current-user";
import { countUnread } from "@/lib/notifications/queries";
import { BellLink } from "./bell-link";

/** For signed-in visitors. Reads the session: render in <Suspense>. */
export async function Bell() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <BellLink userId={user.id} unread={{ count: await countUnread(user.id) }} />
  );
}
