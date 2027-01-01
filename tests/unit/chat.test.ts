import { describe, expect, it } from "vitest";
import { type ChatMessage, lastSeen, unseen } from "@/lib/chat/messages";

const message = (
  id: string,
  sender_type: ChatMessage["sender_type"],
  seen: boolean,
): ChatMessage => ({
  id,
  sender_type,
  content: id,
  created_at: "2027-01-01T00:00:00+00:00",
  read_at: seen ? "2027-01-01T00:01:00+00:00" : null,
});

const talk = [
  message("a", "customer", true),
  message("b", "staff", true),
  message("c", "customer", true),
  message("d", "staff", false),
];

describe("chat messages", () => {
  it("counts only what the other side wrote as unseen", () => {
    expect(unseen(talk, "customer").map((m) => m.id)).toEqual(["d"]);
    expect(unseen(talk, "staff")).toEqual([]);
  });
  it("says the last message was seen, never an earlier one", () => {
    expect(lastSeen(talk, "customer")).toBe("c");
    expect(lastSeen(talk, "staff")).toBeNull();
    expect(lastSeen([], "staff")).toBeNull();
  });
});
