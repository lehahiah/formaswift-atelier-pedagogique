import { beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderSvg, splitSubmaps } from "../spikes/mindmap/src/svg.ts";
import { buildView, countNodes } from "../spikes/mindmap/src/model.ts";
import { bigMap } from "../spikes/mindmap/src/gen.ts";
import { exportJson, importJson, type ProjectData } from "../spikes/data-model/src/index.ts";
import { snapshotFor } from "../spikes/shared/snapshot-for.ts";
import { buildDocx } from "../spikes/export-word/build.ts";
import { buildPdfChromium } from "../spikes/export-pdf/chromium.ts";
import { buildPdfReact } from "../spikes/export-pdf/reactpdf-node.ts";
import { svgToPng } from "../scripts/svg-to-png.ts";
import { fontFaceCss, manrope } from "../spikes/shared/fonts.ts";
import { useManrope } from "../spikes/export-pdf/reactpdf.ts";
import { coverBackground } from "../spikes/shared/charte-node.ts";
import { bigDeroule, draftProject, t01, t04 } from "./helpers.ts";

const OUT = new URL("../artifacts/g1-03/", import.meta.url).pathname;
const OUT_PDF = new URL("../artifacts/g1-04/", import.meta.url).pathname;
const WORK = mkdtempSync(join(tmpdir(), "g1-exports-"));
mkdirSync(OUT, { recursive: true });
mkdirSync(OUT_PDF, { recursive: true });

const unzip = (file: string, part: string) => execFileSync("unzip", ["-p", file, part], { encoding: "utf8", maxBuffer: 1 << 26 });
const decode = (s: string) => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const docText = (file: string) => decode(unzip(file, "word/document.xml").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, ""));
const docHeader = (file: string) => decode(unzip(file, "word/header1.xml").replace(/<[^>]+>/g, ""));
const pdfText = (file: string) => execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8" });
const pdfInfo = (file: string) => execFileSync("pdfinfo", [file], { encoding: "utf8" });
const pages = (file: string) => Number(/Pages:\s+(\d+)/.exec(pdfInfo(file))![1]);
const norm = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ");
const hasSoffice = existsSync("/usr/bin/soffice");

function loPdf(docx: string): string {
  execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", WORK, docx], { stdio: "ignore", timeout: 120000 });
  return join(WORK, docx.split("/").pop()!.replace(/\.docx$/, ".pdf"));
}

const fonts = manrope();
const fontCss = fontFaceCss(fonts);
useManrope(fonts);
let map: Awaited<ReturnType<typeof svgToPng>>;
let svg: string;
const files: Record<string, string> = {};

async function makeAll(name: string, data: ProjectData, audience: "concepteur" | "apprenant") {
  const snap = snapshotFor(audience, data);
  const docx = join(OUT, `${name}.docx`);
  writeFileSync(docx, await buildDocx({ snapshot: snap, map, fonts, cover: coverBackground() }));
  const pdf = join(OUT_PDF, `${name}.chromium.pdf`);
  writeFileSync(pdf, await buildPdfChromium(snap, svg, { fontCss, coverDataUrl: `data:image/png;base64,${Buffer.from(coverBackground()).toString("base64")}` }));
  return { snap, docx, pdf };
}

beforeAll(async () => {
  svg = renderSvg(t01Map());
  map = await svgToPng(svg, 2, fontCss);
  files.t01 = "ok";
}, 60000);

function t01Map() { return t01(); }

describe("G1-03 DOCX réel (T01)", () => {
  it("structure OOXML : tableaux natifs avec en-têtes, titres, sections, pied de page, langue, alt text", async () => {
    const { docx } = await makeAll("T01-concepteur", t01(), "concepteur");
    const x = unzip(docx, "word/document.xml");
    expect((x.match(/<w:tbl>/g) ?? []).length).toBe(6);
    expect((x.match(/<w:tblHeader/g) ?? []).length).toBe(6);
    expect((x.match(/w:val="Heading1"/g) ?? []).length).toBe(7);
    expect(x).toContain('w:val="Title"');
    expect((x.match(/<w:sectPr/g) ?? []).length).toBe(4); // couverture, corps, déroulé paysage, fin
    expect((x.match(/w:orient="landscape"/g) ?? []).length).toBe(1);
    expect(x).toMatch(/<wp:docPr[^>]*descr="Carte des compétences/);
    expect(x).toContain("<w:drawing>");
    expect(unzip(docx, "word/styles.xml")).toContain('w:lang w:val="fr-FR"');
    for (const f of ["footer1.xml", "footer2.xml", "footer3.xml"]) {
      const t = unzip(docx, `word/${f}`);
      expect(t).toContain("© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.");
      expect(t).toContain("NUMPAGES");
    }
    expect(unzip(docx, "docProps/core.xml")).toContain("Gérer un désaccord professionnel");
  });

  it("contenu : accents, apostrophes typographiques, 3 objectifs, 120 min, 2 ressources, aucun tiret cadratin", async () => {
    const { docx } = await makeAll("T01-concepteur", t01(), "concepteur");
    const t = norm(docText(docx));
    for (const s of ["Gérer un désaccord professionnel", "Convenir d’une action", "Distinguer faits et interprétations", "Reformuler un désaccord sans jugement", "Proposer une action de suivi vérifiable", "Grille d’observation", "Synthèse et plan d’action"]) expect(t).toContain(s);
    expect(t).toContain("Durée prévue (activités) 2 h 00");
    expect(t).toContain("2 ressource(s) distincte(s)");
    expect(t).toContain("Objectifs avec activité : 3/3");
    expect(t).not.toContain("—");
    expect(t).not.toContain("undefined");
  });

  it.skipIf(!hasSoffice)("ouverture réelle (LibreOffice) : conversion réussie, pagination, totaux et en-têtes", async () => {
    const { docx } = await makeAll("T01-concepteur", t01(), "concepteur");
    const pdf = loPdf(docx);
    expect(pages(pdf)).toBe(5);
    const t = norm(pdfText(pdf));
    expect(t).toContain("2 h 00");
    expect(t).toContain("Page 2 sur 5");
    const cover = norm(execFileSync("pdftotext", ["-f", "1", "-l", "1", "-layout", pdf, "-"], { encoding: "utf8" }));
    for (const s of ["ATELIER DE CONCEPTION PÉDAGOGIQUE", "Gérer un désaccord professionnel", "Dossier de conception pédagogique", "VERSION CONCEPTEUR", "Durée prévue : 2 h 00"]) expect(cover).toContain(s);
    expect(cover).not.toContain("Page 1 sur");
    expect(t).toContain("Tous droits réservés.");
    expect(pdfInfo(pdf)).toContain("Page size:");
  }, 150000);

  it.skipIf(!hasSoffice)("T15 tableau multi-pages : en-tête répété, lignes non coupées, total correct (60 activités)", async () => {
    const d = bigDeroule(60);
    const { docx, snap } = await makeAll("T15-multipage", d, "concepteur");
    expect(snap.totals.durationMin).toBe(120 + 300);
    const pdf = loPdf(docx);
    const t = pdfText(pdf);
    const headerCount = (t.match(/Repère\s+Durée\s+Séquence/g) ?? []).length;
    expect(headerCount).toBeGreaterThanOrEqual(2);
    expect(norm(t)).toContain("7 h 00");
    expect(pages(pdf)).toBeGreaterThan(4);
  }, 150000);
});

describe("G1-04 PDF réel (T01)", () => {
  it("Chromium : ouvrable, A4, 1 page paysage (déroulé), texte sélectionnable, balisé, langue, titre, 5 pages (couverture comprise)", async () => {
    const { pdf } = await makeAll("T01-concepteur", t01(), "concepteur");
    const info = pdfInfo(pdf);
    expect(info).toMatch(/Pages:\s+5/);
    expect(info).toMatch(/Tagged:\s+yes/);
    expect(info).toContain("Title:           Gérer un désaccord professionnel");
    const sizes = execFileSync("pdfinfo", ["-f", "1", "-l", "5", pdf], { encoding: "utf8" }).match(/size:\s+([\d.]+) x ([\d.]+)/g)!;
    expect(sizes.filter((s) => /841\.\d+ x 594/.test(s))).toHaveLength(1);
    expect(execFileSync("grep", ["-a", "-c", "/Lang (fr)", pdf], { encoding: "utf8" }).trim()).not.toBe("0");
    const t = norm(pdfText(pdf));
    for (const s of ["Gérer un désaccord professionnel", "Convenir d’une action", "Durée prévue (activités) 2 h 00", "Page 2 sur 5", "ATELIER DE CONCEPTION PÉDAGOGIQUE", "Durée prévue : 2 h 00"]) expect(t).toContain(s);
    const p1 = norm(execFileSync("pdftotext", ["-f", "1", "-l", "1", "-layout", pdf, "-"], { encoding: "utf8" }));
    expect(p1).not.toContain("Atelier de conception pédagogique |"); // pas d'en-tête courant sur la couverture
    expect(p1).not.toContain("Page 1 sur");
    expect(t.match(/© 2026 FormaSwift, www\.formaswift\.com\. Tous droits réservés\./g)!.length).toBe(4); // pages 2 à 5 ; la couverture porte le copyright sur son fond officiel (image)
    expect(t).not.toContain("réservés.A Page");
    expect(t).not.toContain("—");
  });

  it("aucun débordement : tous les mots restent dans la page (T15, tableaux multi-pages)", async () => {
    const { pdf } = await makeAll("T15-multipage", bigDeroule(60), "concepteur");
    const bbox = execFileSync("pdftotext", ["-bbox", pdf, "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
    let page = { w: 0, h: 0 }, bad = 0, words = 0;
    for (const line of bbox.split("\n")) {
      const p = /<page width="([\d.]+)" height="([\d.]+)"/.exec(line);
      if (p) { page = { w: Number(p[1]), h: Number(p[2]) }; continue; }
      const w = /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"/.exec(line);
      if (w) { words++; if (Number(w[1]) < 20 || Number(w[3]) > page.w - 20 || Number(w[4]) > page.h - 5) bad++; }
    }
    expect(words).toBeGreaterThan(500);
    expect(bad).toBe(0);
    expect(pages(pdf)).toBeGreaterThan(5);
    expect(pages(pdf)).toBeLessThanOrEqual(18); // A-09 : avant correction, 33 pages ; le déroulé de 65 lignes occupe l'essentiel
    const t = pdfText(pdf);
    expect((t.match(/Repère\s+Durée\s+Séquence/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(norm(t)).toMatch(/\+ 57 autre\(s\) activité\(s\), voir le déroulé/); // o1 : 62 activités liées, 5 affichées
  }, 120000);

  it("cohérence DOCX / PDF / JSON : mêmes totaux, mêmes objectifs, mêmes ressources, même instantané", async () => {
    const { snap, docx, pdf } = await makeAll("T01-concepteur", t01(), "concepteur");
    const w = norm(docText(docx)), p = norm(pdfText(pdf));
    const json = await importJson(await exportJson(t01()));
    expect(json.ok).toBe(true);
    expect(snap.totals).toMatchObject({ durationMin: 120, objectives: 3, distinctResources: 2, activities: 5 });
    for (const text of [w, p]) {
      expect(text).toContain("Durée prévue (activités) 2 h 00");
      expect(text).toContain("2 ressource(s) distincte(s)");
      for (const o of snap.objectives) expect(text).toContain(o.label);
      for (const r of snap.deroule) expect(text).toContain(r.activityTitle);
      expect(text).toContain("Total 2 h 00");
    }
    expect(snap.deroule.reduce((a, r) => a + (r.durationMin ?? 0), 0)).toBe(120);
  });

  it("react-pdf (option B) : ouvrable et mêmes totaux, mais non balisé", async () => {
    const snap = snapshotFor("concepteur");
    const buf = await buildPdfReact(snap, { ...map, cover: coverBackground() });
    const f = join(OUT_PDF, "T01-concepteur.reactpdf.pdf");
    writeFileSync(f, buf);
    const info = pdfInfo(f);
    expect(info).toMatch(/Pages:\s+5/);
    expect(info).toMatch(/Tagged:\s+no/);
    expect(norm(pdfText(f))).toContain("Durée prévue (activités) 2 h 00");
  }, 60000);
});

describe("Exports : parcours alternatifs (T04)", () => {
  it("Word et PDF affichent l'intervalle de durée et le tableau des parcours, sans additionner les alternatives", async () => {
    const { docx, pdf } = await makeAll("T04-parcours", t04(), "concepteur");
    for (const t of [norm(docText(docx)), norm(pdfText(pdf))]) {
      expect(t).toContain("1 h 20 à 1 h 40 selon le parcours");
      expect(t).toContain("Parcours alternatifs");
      expect(t).toContain("Parcours 1");
      expect(t).toContain("Parcours 2");
      expect(t).toContain("Selon le parcours");
      expect(t).not.toContain("Durée prévue (activités) 2 h 00"); // la durée cible (2 h) n'est pas la durée prévue
      expect(t).toContain("Durée prévue (activités) 1 h 20 à 1 h 40 selon le parcours");
    }
  }, 60000);
});

describe("Exports : apprenant, brouillon, cartes volumineuses", () => {
  it("T12 export apprenant : ni note interne ni alertes de conception, dans DOCX et PDF", async () => {
    const { docx, pdf } = await makeAll("T01-apprenant", t01(), "apprenant");
    const { docx: d2, pdf: p2 } = await makeAll("T10-brouillon-apprenant", draftProject(), "apprenant");
    for (const t of [norm(docText(docx)), norm(pdfText(pdf)), norm(docText(d2)), norm(pdfText(p2))]) {
      expect(t).not.toContain("Note fictive");
      expect(t).not.toContain("Note interne");
      expect(t).not.toContain("Alertes de conception");
    }
    for (const t of [docHeader(docx), docHeader(d2), norm(pdfText(pdf)), norm(pdfText(p2))]) expect(t).toContain("Version apprenant");
    const c = await makeAll("T01-concepteur", t01(), "concepteur");
    expect(norm(docText(c.docx))).toContain("Note fictive réservée au concepteur");
    expect(norm(pdfText(c.pdf))).toContain("Note fictive réservée au concepteur");
  });

  it("T10 brouillon : statut, total partiel, 'Non renseigné' et alertes explicites ; jamais zéro implicite", async () => {
    const { docx, pdf, snap } = await makeAll("T10-brouillon", draftProject(), "concepteur");
    expect(snap.status).toBe("brouillon");
    expect(snap.totals).toMatchObject({ durationMin: 100, durationComplete: false });
    for (const t of [norm(docText(docx)), norm(pdfText(pdf))]) {
      expect(t).toContain("Brouillon : des éléments sont incomplets");
      expect(t).toContain("BROUILLON");
      expect(t).toContain("Durée prévue : 1 h 40 (total partiel)");
      expect(t).toContain("1 h 40 (total partiel");
      expect(t).toContain("Non renseigné");
      expect(t).toContain("À partir de 0 min (durée inconnue)");
      expect(t).toContain("n'a aucune évaluation prévue");
      expect(t).toContain("Durée inconnue pour l'activité");
    }
  });

  it("T06 export graphique : 150 nœuds illisibles d'un bloc ; sous-cartes ≤ 40 nœuds lisibles à l'impression A4 paysage", async () => {
    const d = bigMap(150);
    const whole = renderSvg(d);
    const wholeW = Number(/width="(\d+)"/.exec(whole)![1]);
    const LAND_PX = 983; // largeur utile A4 paysage (26 cm à 96 dpi)
    const eff = (w: number) => (12 * LAND_PX) / Math.max(w, LAND_PX); // corps effectif (px) après mise à l'échelle sur la page
    const subs = splitSubmaps(buildView(d).roots, 40);
    const subStats = subs.map((m) => {
      const s = renderSvg(d, { roots: m.roots, collapsed: m.collapsed, title: m.title });
      return { title: m.title, w: Number(/width="(\d+)"/.exec(s)![1]), nodes: (s.match(/data-node=/g) ?? []).length };
    });
    const minSub = Math.min(...subStats.map((s) => eff(s.w)));
    const READABLE_PX = 9.3; // 7 pt imprimés
    writeFileSync(join(OUT, "T06-mesures-lisibilite.json"), JSON.stringify({ wholeWidthPx: wholeW, wholeEffectiveFontPx: +eff(wholeW).toFixed(2), submaps: subStats.length, minSubmapEffectiveFontPx: +minSub.toFixed(2), maxNodesPerSubmap: Math.max(...subStats.map((s) => s.nodes)), seuilLisiblePx: READABLE_PX }, null, 2));
    expect(countNodes(buildView(d).roots)).toBe(150);
    expect(subStats.every((s) => s.nodes <= 40)).toBe(true);
    expect(eff(wholeW)).toBeLessThan(READABLE_PX); // la carte entière n'est pas lisible
    expect(minSub).toBeGreaterThanOrEqual(READABLE_PX); // chaque sous-carte l'est
    const png = await svgToPng(renderSvg(d, { roots: subs[1]!.roots, collapsed: subs[1]!.collapsed }));
    expect(png.png.length).toBeGreaterThan(1000);
  }, 60000);
});
