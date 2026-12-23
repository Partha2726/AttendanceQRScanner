import { defineConfig } from "@playwright/test";

try { process.loadEnvFile(".env.local"); } catch { /* settings may come from the environment instead */ }

const PORT = 3100;
export default defineConfig({
  testDir: "e2e",
  workers: 1, // every test shares one database
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 180_000,
    env: { INITIAL_ADMIN_EMAILS: "e2e.boss@example.com", ENABLE_STUDENT_DASHBOARD: process.env.E2E_STUDENTS ?? "true", EMAIL_TRANSPORT: "test", EMAIL_DAILY_CAP: "450" },
  },
});
