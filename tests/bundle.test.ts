import { describe, expect, it } from "vitest";
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;

async function measure(entry: string) {
  const r = await build({
    entryPoints: [join(ROOT, entry)], bundle: true, minify: true, format: "esm", platform: "browser", target: "es2022",
    write: false, metafile: true, logLevel: "silent", outfile: "out.js",
  });
  const code = r.outputFiles[0]!.contents;
  const inputs = Object.keys(r.metafile.inputs);
  return { bytes: code.length, gzip: gzipSync(code).length, inputs, zodClassic: inputs.filter((i) => /node_modules\/zod\/v4\/classic\//.test(i)) };
}

const ENTRIES: Record<string, string> = {
  "noyau de données (index.ts)": "spikes/data-model/src/index.ts",
  "carte mentale (interface)": "spikes/mindmap/web/app.ts",
  "persistance (interface)": "spikes/persistence/web/app.ts",
  "exports Word et PDF (chargés à la demande)": "spikes/export-word/web/app.ts",
};

describe("G2-02 : le code de production n'embarque jamais Zod complet", () => {
  it("aucun fichier de production n'importe `zod` (seul schema-full.ts, référence de test, le fait)", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name) && !p.endsWith("schema-full.ts") && /from\s+["']zod["']/.test(readFileSync(p, "utf8"))) offenders.push(relative(ROOT, p));
      }
    };
    walk(join(ROOT, "spikes"));
    walk(join(ROOT, "scripts"));
    expect(offenders).toEqual([]);
  });

  it("poids des bundles : aucun module `zod/v4/classic`, noyau et interfaces sous le plafond", async () => {
    const out: Record<string, unknown> = {};
    for (const [name, entry] of Object.entries(ENTRIES)) {
      const m = await measure(entry);
      out[name] = { entree: entry, octetsMinifies: m.bytes, octetsGzip: m.gzip, modulesZodClassique: m.zodClassic.length };
      expect(m.zodClassic, `${name} embarque Zod complet`).toEqual([]);
      if (!name.startsWith("exports")) expect(m.gzip, `${name} dépasse le plafond (100 Ko gzip)`).toBeLessThan(100 * 1024);
    }
    writeFileSync(join(ROOT, "reports/g2-02-bundles.json"), JSON.stringify(out, null, 2) + "\n");
    // le noyau doit rester très léger : c'est la preuve que le schéma complet ne revient pas par un import indirect
    expect((out["noyau de données (index.ts)"] as any).octetsGzip).toBeLessThan(40 * 1024);
  }, 120000);
});
