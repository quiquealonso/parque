// instalar-hook.js — Fase 7 (plan.md, apartado 8)
// Lo ejecuta "npm install" (script "prepare"): le dice a git que use los hooks de .githooks/.
// Así el hook pre-push va en el repositorio y lo tiene cualquiera que clone el proyecto.
// En Vercel no hace falta (no se hace push desde allí): si falla, solo se avisa.
import { execSync } from "node:child_process";

try {
  execSync("git config core.hooksPath .githooks");
  console.log("Hook pre-push activat (.githooks/pre-push)");
} catch {
  console.log("No s'ha pogut activar el hook (sense git?). No passa res.");
}
