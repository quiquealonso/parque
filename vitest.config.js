// vitest.config.js — Configuración de los tests (plan.md, apartado 8)
// Coverage al 100 % obligatorio en la lógica del juego (src/joc) y en los servicios (src/services).
// Si no se llega al 100 %, "npm run coverage" falla (y así Vercel no publica).
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    // Claves falsas: los tests NUNCA llaman al Supabase real (fetch va simulado)
    env: {
      VITE_SUPABASE_URL: "https://test.supabase.co",
      VITE_SUPABASE_KEY: "anon-key-test",
    },
    coverage: {
      provider: "v8",
      include: ["src/joc/**/*.js", "src/services/**/*.js"],
      reporter: ["text", "html"],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
