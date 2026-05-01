import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Provide safe defaults for VITE_* placeholders used in index.html so that
  // `npm run dev` / `npm run build` work without a local .env file. Vite's
  // HTML transform calls decodeURI on URL attributes; an unresolved literal
  // like `%VITE_SITE_URL%` would otherwise throw.
  const env = loadEnv(mode, process.cwd(), "VITE_");
  process.env.VITE_SITE_URL =
    env.VITE_SITE_URL ?? process.env.VITE_SITE_URL ?? "http://localhost:8080";
  process.env.VITE_ROBOTS =
    env.VITE_ROBOTS ?? process.env.VITE_ROBOTS ?? "noindex, nofollow";

  return {
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
  };
});
