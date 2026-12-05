import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // Vitest 5 defaults clearMocks to true, which wipes mock.calls before
    // every test. In the vitest-cucumber suites each Gherkin step is its own
    // test, so a Then step asserting on calls made in the When step would see
    // nothing. The suites reset their own mocks per scenario instead.
    clearMocks: false,
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      "functions/**/*.{test,spec}.{ts,tsx}",
      "features/api/**/*.{test,spec}.{ts,tsx}",
      "scripts/**/*.{test,spec}.{ts,tsx}",
    ],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
