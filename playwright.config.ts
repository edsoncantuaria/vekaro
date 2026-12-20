import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e", timeout: 90000, workers: 1,
  use: { baseURL: "http://127.0.0.1:4183", actionTimeout: 15000 },
  webServer: {
    command: "npm run build && rm -f /tmp/vekaro-e2e.db /tmp/vekaro-e2e.db-wal /tmp/vekaro-e2e.db-shm && PORT=4183 APP_URL=http://127.0.0.1:4183 VEKARO_DB=/tmp/vekaro-e2e.db PIX_KEY=oficina@exemplo.com.br node dist/main.js",
    url: "http://127.0.0.1:4183/api/health", reuseExistingServer: false, timeout: 180000,
  },
});
