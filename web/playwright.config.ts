import { defineConfig } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

// The API must be running and seeded, and the app must be built, before this starts.
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: "list",
  // uses the Chrome that is already installed instead of downloading a browser
  use: { baseURL, channel: "chrome" },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run start -- -p 3100", url: baseURL, reuseExistingServer: true },
});
