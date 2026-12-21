import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    env: {
      APP_ENV: "test",
      AUTH_SECRET: "test-auth-secret-that-is-long-enough",
      AUTH_ISSUER: "nexara-wacrm",
      AUTH_AUDIENCE: "nexara-wacrm",
      ENCRYPTION_KEY: "0000000000000000000000000000000000000000000000000000000000000000",
      META_APP_SECRET: "test-meta-app-secret",
      META_WEBHOOK_VERIFY_TOKEN: "test-verify-token",
      META_APP_ID: "1234567890",
    },
    clearMocks: true,
  },
});
