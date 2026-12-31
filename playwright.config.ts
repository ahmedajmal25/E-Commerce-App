import { defineConfig, devices } from "@playwright/test";

// Ports and a database of their own, so a run never touches the shops you work on.
const WEB = "http://localhost:3100";
const API = "http://127.0.0.1:8100";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: WEB,
    locale: "en-GB",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "phone", use: devices["Pixel 7"] },
  ],
  webServer: [
    {
      name: "API",
      command: "sh ../e2e/start-api.sh",
      cwd: "backend",
      url: `${API}/api/health`,
      env: {
        DEBUG: "true",
        DATABASE_URL: "sqlite:///e2e.sqlite3",
        FRONTEND_URL: WEB,
        RATE_LIMITS: "off",
        // Set, but empty, so that backend/.env can't turn on real emails, payments or AI.
        EMAIL_HOST: "",
        STRIPE_SECRET_KEY: "",
        STRIPE_WEBHOOK_SECRET: "",
        AI_API_KEY: "",
      },
    },
    {
      name: "Website",
      command: "npm run build && npx next start -p 3100",
      url: WEB,
      timeout: 180_000,
      env: { API_URL: API, ROOT_DOMAIN: "localhost" },
    },
  ],
});
