import { defineConfig, devices } from '@playwright/test';

const commandeBackend =
  process.platform === 'win32'
    ? '..\\backend\\mvnw.cmd -f ..\\backend\\pom.xml spring-boot:run'
    : '../backend/mvnw -f ../backend/pom.xml spring-boot:run';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  webServer: [
    {
      command: commandeBackend,
      url: 'http://localhost:8081/actuator/health',
      timeout: 180_000,
      reuseExistingServer: true,
    },
    {
      command: 'npm start',
      url: 'http://localhost:4200',
      timeout: 180_000,
      reuseExistingServer: true,
    },
  ],
  use: {
    baseURL: process.env['STOCKCHAIN_BASE_URL'] ?? 'http://localhost:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
