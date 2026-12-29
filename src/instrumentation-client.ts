// Runs before the rest of the browser code. Zod tries `new Function` once to see
// whether it may write its own code; the site's policy refuses that and the
// browser reports it as an attack. This is `z.config({ jitless: true })`, without
// bringing Zod to the pages that do not use it.
(
  globalThis as { __zod_globalConfig?: { jitless?: boolean } }
).__zod_globalConfig = { jitless: true };

export {};
