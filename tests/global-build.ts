import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

/** Construit l'application UNE seule fois pour tous les fichiers de test de bout en bout (évite les constructions concurrentes). */
export default function setup() {
  const root = resolve(new URL("..", import.meta.url).pathname);
  execFileSync("npm", ["run", "build"], { cwd: root, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: "pipe", timeout: 240000 });
}
