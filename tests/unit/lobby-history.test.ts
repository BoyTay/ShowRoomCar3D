import { describe, expect, test } from "vitest";
import { carHistoryState, readLobbyState } from "@/lib/lobby/history";

describe("readLobbyState", () => {
  test.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "lobby"],
    ["an empty object", {}],
    ["lobby not true", { lobby: "x" }],
    ["slug not a string", { lobby: true, slug: 3 }],
    ["slug missing", { lobby: true }],
    ["an empty slug", { lobby: true, slug: "" }],
  ])("%s → null", (_, state) => {
    expect(readLobbyState(state)).toBeNull();
  });

  test("the hall without a car is valid", () => {
    expect(readLobbyState({ lobby: true, slug: null })).toEqual({
      lobby: true,
      slug: null,
    });
  });

  test("carHistoryState round-trips", () => {
    expect(readLobbyState(carHistoryState("a"))).toEqual({
      lobby: true,
      slug: "a",
    });
    expect(readLobbyState(carHistoryState(null))).toEqual(
      carHistoryState(null),
    );
  });

  test("keeps only the lobby's keys from a state the router extended", () => {
    // Next.js copies its own keys (__NA, the tree) into every history state.
    const state = {
      ...carHistoryState("solvane-aria-gt-2025"),
      __NA: true,
      __PRIVATE_NEXTJS_INTERNALS_TREE: { tree: [] },
    };
    expect(readLobbyState(state)).toEqual({
      lobby: true,
      slug: "solvane-aria-gt-2025",
    });
  });
});
