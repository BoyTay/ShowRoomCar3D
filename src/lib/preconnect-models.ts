import { preconnect } from "react-dom";
import { publicEnv } from "@/lib/env";

/**
 * For pages that open a 3D model at once: models come straight from Storage,
 * and a fetched file needs a CORS connection. Photos do not (see
 * publicAssetUrl), so other pages leave the line to them.
 */
export function preconnectModels() {
  preconnect(publicEnv().NEXT_PUBLIC_SUPABASE_URL, {
    crossOrigin: "anonymous",
  });
}
