/** Characters in one message. The database would take 4000. */
export const MAX_MESSAGE = 1000;
/** Characters in one question to the chatbot. */
export const MAX_QUESTION = 500;
/** The latest ones shown; older ones stay in the database. */
export const SHOWN_MESSAGES = 100;

export type ChatMessage = {
  id: string;
  sender_type: "customer" | "staff" | "bot";
  content: string;
  created_at: string;
  read_at: string | null;
};

export type Side = "customer" | "staff";

/** What the other side wrote and this one has not seen. */
export const unseen = (messages: ChatMessage[], side: Side) =>
  messages.filter((m) => m.sender_type !== side && !m.read_at);

/** The last message of `side`, if the other one has seen it. */
export function lastSeen(messages: ChatMessage[], side: Side) {
  const last = messages.findLast((m) => m.sender_type === side);
  return last?.read_at ? last.id : null;
}
