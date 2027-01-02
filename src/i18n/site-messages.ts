import type { Messages } from "next-intl";

/**
 * Texts the browser has no use for outside the admin area, which hands its
 * forms the full set itself. The others are only read on the server. Every page
 * carries what is left, so a namespace belongs here unless a client component
 * on a public page reads it.
 */
const SERVER_ONLY = [
  "Admin",
  "AdminBookings",
  "AdminCars",
  "AdminCatalog",
  "AdminChats",
  "AdminComponents",
  "AdminHall",
  "AdminInquiries",
  "AdminOrders",
  "BotAnswers",
  "Footer",
  "Legal",
  "Metadata",
  "NotFound",
] as const satisfies (keyof Messages)[];

export function siteMessages(messages: Messages) {
  const site: Partial<Messages> = { ...messages };
  for (const name of SERVER_ONLY) delete site[name];
  return site;
}
