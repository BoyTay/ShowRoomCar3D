import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import i18next from "eslint-plugin-i18next";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // NFR-11: every UI string goes through messages/*.json, never hard-coded in JSX.
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    ignores: ["src/components/ui/**"],
    plugins: { i18next },
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          // Only attributes a person reads; href, name, variant etc. are code.
          "jsx-attributes": {
            include: ["alt", "title", "placeholder", "aria-label"],
          },
          // Defaults plus next-intl's t.rich / t.markup / t.has message lookups.
          callees: {
            exclude: [
              "i18n(ext)?",
              "t",
              "t\\.(rich|markup|has)",
              // Extra translators for another namespace: tAuth, tLang…
              "t[A-Z][A-Za-z]*",
              "require",
              "addEventListener",
              "removeEventListener",
              "postMessage",
              "getElementById",
              "dispatch",
              "commit",
              "includes",
              "indexOf",
              "endsWith",
              "startsWith",
            ],
          },
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/types/database.ts",
  ]),
]);

export default eslintConfig;
