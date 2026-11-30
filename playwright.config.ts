import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:3100", trace: "off" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "bash scripts/e2e-server.sh",
    url: "http://localhost:3100",
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    env: { ADMIN_USERNAME: "owner" },
  },
});
