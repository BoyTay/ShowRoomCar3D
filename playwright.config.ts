import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { FAKE_AI_ENV } from "./scripts/fake-ai.mjs";
import { FAKE_VNPAY_ENV } from "./scripts/fake-vnpay.mjs";

// Local runs read the Supabase keys from .env.local; CI exports them instead.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI draws 3D without a GPU: the long hall journeys take 20 to 35 s there.
  // One frame of the hall can take over a second, and a label needs a few.
  timeout: process.env.CI ? 90_000 : 30_000,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  workers: 1,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    // Vietnamese is the default locale: paths have no prefix.
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Software WebGL 2 so the 3D lobby renders in headless Chromium.
        launchOptions: {
          args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        },
      },
    },
  ],
  // Tests run against the production build: `npm run build` first.
  // The payment gateway and the language model are stand-ins, never the real ones.
  webServer: [
    {
      command: "node scripts/fake-vnpay.mjs",
      url: "http://localhost:4010",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "node scripts/fake-ai.mjs",
      url: "http://localhost:4011",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run start",
      env: { ...FAKE_VNPAY_ENV, ...FAKE_AI_ENV },
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
