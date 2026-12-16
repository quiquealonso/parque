// vitest.integracio.config.js — Pruebas de integración contra el Supabase REAL (fase 5)
// Uso: npm run test:integracio   (necesita .env con VITE_SUPABASE_URL, VITE_SUPABASE_KEY,
//      TEST_EMAIL y TEST_PASSWORD). NO entra en "npm test" ni en el coverage: necesita red.
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  test: {
    include: ["integracio/**/*.test.js"],
    environment: "happy-dom",
    env: loadEnv(mode, process.cwd(), ""),   // todo el .env (también TEST_EMAIL / TEST_PASSWORD)
    testTimeout: 20000,
    fileParallelism: false,
  },
}));
