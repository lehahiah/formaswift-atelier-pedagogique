/** Registre des dépendances et licences (G1-06), généré depuis node_modules : aucune donnée saisie à la main. */
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const direct: Record<string, "production" | "développement"> = {};
for (const k of Object.keys(pkg.dependencies ?? {})) direct[k] = "production";
for (const k of Object.keys(pkg.devDependencies ?? {})) direct[k] = "développement";

type Info = { name: string; version: string; license: string; repo: string; deps: string[] };
const read = (dir: string): Info | null => {
  const f = join(dir, "package.json");
  if (!existsSync(f)) return null;
  const p = JSON.parse(readFileSync(f, "utf8"));
  const lic = typeof p.license === "string" ? p.license : p.license?.type ?? (Array.isArray(p.licenses) ? p.licenses.map((l: any) => l.type).join(" OR ") : "INCONNUE");
  const repo = typeof p.repository === "string" ? p.repository : p.repository?.url ?? p.homepage ?? "";
  return { name: p.name, version: p.version, license: lic, repo, deps: Object.keys({ ...(p.dependencies ?? {}), ...(p.optionalDependencies ?? {}) }) };
};
const nm = join(root, "node_modules");
const find = (name: string) => read(join(nm, name));

// parcours transitif : d'abord depuis les dépendances de production, puis depuis celles de développement
const seen = new Map<string, Info>();
const prodSet = new Set<string>();
const walk = (name: string, prod: boolean) => {
  const i = find(name);
  if (!i || (prod ? prodSet.has(name) : seen.has(name))) return;
  seen.set(name, i);
  if (prod) prodSet.add(name);
  for (const d of i.deps) walk(d, prod);
};
for (const [n, kind] of Object.entries(direct)) if (kind === "production") walk(n, true);
for (const [n, kind] of Object.entries(direct)) if (kind === "développement") walk(n, false);

/** Licences non permissives examinées à la main (30/11/2026). Toute nouvelle entrée sans note reste « À EXAMINER ». */
const REVIEWED: Record<string, string> = {
  "@img/sharp-libvips-linux-x64": "binaire libvips de `sharp` (optimisation d'images de Next.js), outil de compilation. Non inclus dans `out/` : l'export statique utilise des images non optimisées. Si un jour distribué, les obligations de la LGPL s'appliquent (à instruire).",
  "caniuse-lite": "données de compatibilité des navigateurs lues à la compilation (browserslist). Non incluses dans `out/`. Attribution à prévoir si elles étaient redistribuées.",
};

const rows = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
const permissive = /^(MIT|ISC|BSD-[23]-Clause|Apache-2\.0|0BSD|BlueOak-1\.0\.0|Unlicense|CC0-1\.0|Python-2\.0|MIT-0)$/;
const ok = (l: string) => l.replace(/[()]/g, "").split(/ OR | AND /).some((x) => permissive.test(x.trim()));
const lines = [
  "# Registre des dépendances et licences (G1)",
  "",
  `Généré par \`npm run g1:licences\` le ${new Date().toISOString().slice(0, 10)} depuis \`node_modules\` (versions exactes verrouillées dans package-lock.json).`,
  "",
  `${rows.length} paquets dans l'arbre (dont ${[...prodSet].length} atteints depuis une dépendance de production).`,
  "",
  "| Paquet | Version | Licence | Portée | Directe | Permissive |",
  "|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.version} | ${r.license} | ${prodSet.has(r.name) ? "production" : "développement"} | ${direct[r.name] ? "oui" : "non"} | ${ok(r.license) ? "oui" : "À EXAMINER"} |`),
  "",
  `À examiner : ${rows.filter((r) => !ok(r.license)).map((r) => `${r.name} (${r.license})`).join(", ") || "aucun"}.`,
  "",
  ...(rows.filter((r) => !ok(r.license)).length ? ["## Notes d'examen des licences non permissives", "", ...rows.filter((r) => !ok(r.license)).map((r) => `- **${r.name}** (${r.license}) : ${REVIEWED[r.name] ?? "AUCUNE NOTE : à examiner avant toute distribution."}`), ""] : []),
  "",
  "## Actifs hors npm",
  "",
  "| Actif | Version | Licence | Fichier de licence | Remarque |",
  "|---|---|---|---|---|",
  "| Manrope Regular et Bold (TTF) | 4.504 | SIL Open Font License 1.1 | `assets/fonts/manrope/OFL.txt` | Fichiers et texte de licence fournis par FormaSwift le 30/11/2026, intégrés tels quels (nom réservé non utilisé pour une version modifiée). Pas de variante italique : l'italique est synthétisé ou absent. |",
  "",
  "Limite : la licence est lue dans le champ `license` de chaque package.json ; elle n'est pas validée juridiquement, et les licences des fichiers inclus (polices, binaires) ne sont pas auditées. Voir DEC-G1-007.",
];
mkdirSync(join(root, "reports"), { recursive: true });
writeFileSync(join(root, "reports/REGISTRE_DEPENDANCES_LICENCES.md"), lines.join("\n") + "\n");
console.log(lines.slice(4, 6).join(" "), "\nÀ examiner :", rows.filter((r) => !ok(r.license)).map((r) => `${r.name} (${r.license})`));
