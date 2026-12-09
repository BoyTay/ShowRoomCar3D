/** Mailpit bundled with the local Supabase stack (`supabase status` → MAILPIT_URL). */
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type Summary = { ID: string; Created: string };

/**
 * Waits for the newest email to `to` and returns the first Supabase auth link in it
 * (confirmation or recovery). Polls because delivery is asynchronous.
 */
export async function getLatestEmailLink(
  to: string,
  { timeoutMs = 15_000, after = new Date(0) } = {},
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const { messages = [] } = (await res.json()) as { messages?: Summary[] };
    const latest = messages.find((m) => new Date(m.Created) >= after);
    if (latest) {
      const msg = (await (
        await fetch(`${MAILPIT_URL}/api/v1/message/${latest.ID}`)
      ).json()) as { Text: string };
      const link = msg.Text.match(/https?:\/\/\S+\/auth\/v1\/verify\S+/)?.[0];
      if (!link) throw new Error(`no auth link in the email to ${to}`);
      return link;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no email to ${to} within ${timeoutMs} ms`);
}
