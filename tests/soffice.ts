import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Convertit un document en PDF avec LibreOffice. Chaque appel a son propre profil utilisateur : LibreOffice verrouille son profil,
 * et plusieurs fichiers de test lancent des conversions en même temps (sans cela, l'une d'elles échoue de façon intermittente).
 */
export function sofficeToPdf(file: string, outDir: string): void {
  const profile = mkdtempSync(join(tmpdir(), "lo-profile-"));
  execFileSync("soffice", [`-env:UserInstallation=file://${profile}`, "--headless", "--convert-to", "pdf", "--outdir", outDir, file], { stdio: "ignore", timeout: 120000 });
}
