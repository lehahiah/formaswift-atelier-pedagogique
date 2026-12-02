/**
 * Banc d'essai de l'import d'un référentiel (G2-27) : lit un PDF local comme l'application (pdf.js, cellules, gouttières),
 * puis affiche ce que l'import en tirerait. Les PDF de tiers ne sont jamais versionnés : on passe leur chemin en argument.
 *   npx tsx scripts/banc-referentiel.mts chemin/vers/referentiel.pdf [--sans-cellules] [--texte]
 */
import { readFileSync } from "node:fs";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { clipRects } from "../src/domain/pdfcells.ts";
import { layoutPdfText, type LayoutStats, type PdfPage } from "../src/domain/pdftext.ts";
import { extractReferentiel } from "../src/domain/referentiel.ts";

const file = process.argv[2];
if (!file) { console.error("Indiquez le chemin d'un PDF."); process.exit(1); }
const noBoxes = process.argv.includes("--sans-cellules");
const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), useSystemFonts: true }).promise;
const pages: PdfPage[] = [];
for (let i = 1; i <= doc.numPages; i++) {
  const p = await doc.getPage(i); const vp = p.getViewport({ scale: 1 }); const c = await p.getTextContent();
  const boxes = noBoxes ? [] : clipRects(await p.getOperatorList() as never, { save: OPS.save, restore: OPS.restore, transform: OPS.transform, constructPath: OPS.constructPath, clip: OPS.clip, eoClip: OPS.eoClip }, vp.height);
  pages.push({ width: vp.width, height: vp.height, boxes, items: c.items.flatMap((it) => ("str" in it ? [{ str: it.str, x: it.transform[4]!, y: vp.height - it.transform[5]!, w: it.width, h: it.height }] : [])) });
}
const stats: LayoutStats = { cellPages: 0, gutterPages: 0 };
const text = layoutPdfText(pages, stats);
if (process.argv.includes("--texte")) console.log(text);
const e = extractReferentiel(text);
console.log(`${pages.length} page(s) ; tableaux lus par cellules sur ${stats.cellPages} page(s), par gouttières sur ${stats.gutterPages}`);
console.log(`Carte : ${e.competencies.length} ; objectifs : ${e.objectives.length} (dont ${e.objectives.filter((o) => o.under !== null).length} rattachés) ; critères : ${e.criteria.length}`);
for (const c of e.competencies) console.log(`  ${"  ".repeat(c.depth - 1)}[carte] ${c.text}`);
for (const o of e.objectives) console.log(`  [objectif] ${o.text}`);
for (const c of e.criteria) console.log(`  [critère] ${c.text}`);
