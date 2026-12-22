import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    environment: "node",
    // next-intl imports "next/navigation" without an extension, which Node ESM
    // cannot resolve from node_modules; let Vite resolve it instead.
    server: { deps: { inline: ["next-intl"] } },
  },
});
