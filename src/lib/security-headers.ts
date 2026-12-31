/** Built into the headers of every page: see next.config.ts. */
type Options = {
  supabaseUrl: string | undefined;
  /** Where a deposit is paid. */
  payUrl: string | undefined;
  dev: boolean;
};

const origin = (url: string | undefined): string[] =>
  url ? [new URL(url).origin] : [];

/**
 * What a page may load, and from where. Scripts written into the page itself
 * stay allowed: Next.js puts its own there, and telling them apart by a number
 * used once would mean building every page anew for every visitor.
 */
export function contentSecurityPolicy({
  supabaseUrl,
  payUrl,
  dev,
}: Options): string {
  const supabase = origin(supabaseUrl);
  const policy: Record<string, string[]> = {
    "default-src": ["'self'"],
    // wasm: the decoder of the 3D models. React needs eval in development only.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...supabase],
    "media-src": ["'self'", "blob:", ...supabase],
    "font-src": ["'self'"],
    // blob: and data: are read back by the 3D loader (textures, the decoder).
    // ws: is how the database tells the page about new notifications.
    "connect-src": [
      "'self'",
      "data:",
      "blob:",
      ...supabase,
      ...supabase.map((site) => site.replace(/^http/, "ws")),
    ],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "frame-ancestors": ["'none'"],
    // Also covers where a form's answer leads: paying, and signing in with Google.
    "form-action": [
      "'self'",
      ...supabase,
      "https://accounts.google.com",
      ...origin(payUrl || "https://sandbox.vnpayment.vn"),
    ],
  };
  return Object.entries(policy)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

export const securityHeaders = (options: Options) => [
  { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];
