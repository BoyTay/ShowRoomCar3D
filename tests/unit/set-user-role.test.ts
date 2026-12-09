import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { setUserRole } from "@/lib/admin/set-user-role";
import type { Database } from "@/types/database";

const ADMIN_ID = "00000000-0000-4000-8000-00000000000a";
const TARGET_ID = "00000000-0000-4000-8000-00000000000c";

type Fake = {
  current?: { role: string } | null;
  updated?: { id: string }[];
  updateError?: { message: string; code?: string } | null;
};

/** Minimal stand-in for the supabase-js query builder used by setUserRole. */
function fakeDb({
  current = { role: "customer" },
  updated = [{ id: TARGET_ID }],
  updateError = null,
}: Fake = {}) {
  const update = vi.fn(() => ({
    eq: () => ({
      select: async () => ({
        data: updateError ? null : updated,
        error: updateError,
      }),
    }),
  }));
  const insert = vi.fn(async () => ({ error: null }));
  const from = vi.fn((table: string) => {
    if (table === "audit_logs") return { insert };
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: current, error: null }),
        }),
      }),
      update,
    };
  });
  return {
    db: { from } as unknown as SupabaseClient<Database>,
    update,
    insert,
  };
}

const admin = { id: ADMIN_ID, role: "admin" as const };

describe("setUserRole", () => {
  it("forbids a staff actor and never updates", async () => {
    const f = fakeDb();
    const res = await setUserRole(
      { db: f.db, actor: { id: ADMIN_ID, role: "staff" } },
      { userId: TARGET_ID, role: "staff" },
    );
    expect(res).toEqual({ ok: false, error: "forbidden" });
    expect(f.update).not.toHaveBeenCalled();
  });

  it("refuses an admin changing their own role", async () => {
    const f = fakeDb();
    const res = await setUserRole(
      { db: f.db, actor: admin },
      { userId: ADMIN_ID, role: "customer" },
    );
    expect(res).toEqual({ ok: false, error: "self_change" });
    expect(f.update).not.toHaveBeenCalled();
  });

  it.each([
    { userId: "not-a-uuid", role: "staff" },
    { userId: TARGET_ID, role: "owner" },
  ])("rejects invalid input %o", async (input) => {
    const f = fakeDb();
    const res = await setUserRole({ db: f.db, actor: admin }, input as never);
    expect(res).toEqual({ ok: false, error: "invalid" });
  });

  it("reports an unknown user as not_found", async () => {
    const f = fakeDb({ current: null });
    const res = await setUserRole(
      { db: f.db, actor: admin },
      { userId: TARGET_ID, role: "staff" },
    );
    expect(res).toEqual({ ok: false, error: "not_found" });
  });

  it("reports an update touching no rows as not_found", async () => {
    const f = fakeDb({ updated: [] });
    const res = await setUserRole(
      { db: f.db, actor: admin },
      { userId: TARGET_ID, role: "staff" },
    );
    expect(res).toEqual({ ok: false, error: "not_found" });
    expect(f.insert).not.toHaveBeenCalled();
  });

  it("maps the database last_admin guard", async () => {
    const f = fakeDb({
      current: { role: "admin" },
      updateError: { message: "last_admin", code: "P0001" },
    });
    const res = await setUserRole(
      { db: f.db, actor: admin },
      { userId: TARGET_ID, role: "customer" },
    );
    expect(res).toEqual({ ok: false, error: "last_admin" });
    expect(f.insert).not.toHaveBeenCalled();
  });

  it("changes the role and writes an audit entry", async () => {
    const f = fakeDb();
    const res = await setUserRole(
      { db: f.db, actor: admin },
      { userId: TARGET_ID, role: "staff" },
    );
    expect(res).toEqual({ ok: true });
    expect(f.update).toHaveBeenCalledWith({ role: "staff" });
    expect(f.insert).toHaveBeenCalledWith({
      actor_id: ADMIN_ID,
      action: "user.role_changed",
      entity: "profiles",
      entity_id: TARGET_ID,
      details: { from: "customer", to: "staff" },
    });
  });
});
