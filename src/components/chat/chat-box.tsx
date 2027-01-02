import { getCurrentUser } from "@/lib/auth/current-user";
import { needsConsent } from "@/lib/auth/consent";
import { readMyChat } from "@/lib/chat/queries";
import { modelProvider } from "@/lib/chatbot/model";
import { ChatWidget } from "./chat-widget";

/** At the foot of every public page. Reads the session: render in <Suspense>. */
export async function ChatBox() {
  const user = await getCurrentUser();
  if (user && (user.role !== "customer" || needsConsent(user.profile)))
    return null;
  return (
    <ChatWidget
      // Another account starts afresh.
      key={user?.id ?? "guest"}
      signedIn={user !== null}
      provider={modelProvider()}
      chat={user ? await readMyChat(user.id) : null}
    />
  );
}
