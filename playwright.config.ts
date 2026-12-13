import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e", timeout: 90000, workers: 1,
  use: { baseURL: "http://127.0.0.1:4183" },
  webServer: {
    command: "npm run build && rm -f /tmp/krevta-e2e.db /tmp/krevta-e2e.db-wal /tmp/krevta-e2e.db-shm && PORT=4183 APP_URL=http://127.0.0.1:4183 KREVTA_DB=/tmp/krevta-e2e.db PIX_KEY=oficina@exemplo.com.br node dist/main.js",
    url: "http://127.0.0.1:4183/api/health", reuseExistingServer: false, timeout: 180000,
  },
});
