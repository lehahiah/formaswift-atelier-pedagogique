/**
 * Banc d'essai de l'import d'un programme ou d'un syllabus (G2-32) : lit un PDF local comme l'application (pdf.js, lecture ligne par ligne),
 * puis affiche ce que la relecture proposerait. Les PDF de tiers ne sont jamais versionnés : on passe leur chemin en argument.
 *   npx tsx scripts/banc-programme.mts chemin/vers/programme.pdf [--texte]
 */
import { readFileSync } from "node:fs";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { clipRects } from "../src/domain/pdfcells.ts";
import { pdfRowsText } from "../src/domain/pdfrows.ts";
import type { PdfPage } from "../src/domain/pdftext.ts";
import { draftTotals, extractProgramme } from "../src/domain/programmeImport.ts";

const file = process.argv[2];
if (!file) { console.error("Indiquez le chemin d'un PDF."); process.exit(1); }
const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), useSystemFonts: true }).promise;
const pages: PdfPage[] = [];
let nBoxes = 0;
for (let i = 1; i <= doc.numPages; i++) {
  const p = await doc.getPage(i); const vp = p.getViewport({ scale: 1 }); const c = await p.getTextContent();
  const boxes = clipRects(await p.getOperatorList() as never, { save: OPS.save, restore: OPS.restore, transform: OPS.transform, constructPath: OPS.constructPath, clip: OPS.clip, eoClip: OPS.eoClip }, vp.height);
  nBoxes += boxes.length;
  pages.push({ width: vp.width, height: vp.height, boxes, items: c.items.flatMap((it) => ("str" in it ? [{ str: it.str, x: it.transform[4]!, y: vp.height - it.transform[5]!, w: it.width, h: it.height || Math.hypot(it.transform[0]!, it.transform[1]!) }] : [])) });
}
const text = pdfRowsText(pages);
if (process.argv.includes("--texte")) { console.log(text.replace(/\t/g, " ⇥ ")); console.log("──────────"); }
const d = extractProgramme(text);
const h = (m: number | null) => (m === null ? "?" : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`);
console.log(`${pages.length} page(s), ${nBoxes} rectangle(s) de cellule`);
console.log(`Titre : ${d.title}\nPublic : ${d.audience ?? "(non trouvé)"}\nDurée annoncée : ${h(d.announcedMin)}${d.noPrerequisites ? "\nAucun prérequis" : ""}`);
console.log(`Objectifs (${d.objectives.length}) :`); for (const o of d.objectives) console.log(`  - ${o.label}${o.level ? ` [N${o.level.level}]` : ""}${o.warn ? ` [à vérifier → ${o.suggestion ?? "?"}]` : ""}`);
console.log(`Plan (${d.sequences.length} séquences) :`);
for (const s of d.sequences) { console.log(`  # ${s.title}${s.announcedMin !== null ? ` (annoncée ${h(s.announcedMin)})` : ""}`); for (const a of s.activities) console.log(`      · ${a.title} | ${a.format ?? "à préciser"} | ${h(a.durationMin)}`); }
console.log("Totaux :", draftTotals(d));
console.log("Mentions :"); for (const [k, v] of Object.entries(d.offer)) console.log(`  ${k} : ${v}`);
for (const [k, v] of Object.entries(d.org)) console.log(`  [structure] ${k} : ${v}`);
