import "server-only";
import { cache } from "react";
import { createServerSupabase } from "@/lib/supabase/server";
import { getDisplayRates } from "./latest";

/** Rates for this request; shared by every <Price> and <RateCredit> on the page. */
export const getRequestRates = cache(async () =>
  getDisplayRates(await createServerSupabase()),
);
