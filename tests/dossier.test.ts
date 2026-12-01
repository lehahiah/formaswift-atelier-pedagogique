import { describe, expect, it, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dossierBlocks, documentBlocks, fixtureToAtelier, inlineText, type Block, type ProjectData } from "../src/domain/index.ts";
import { renderSvg } from "../src/domain/mindmap/svg.ts";
import { buildProgrammeDocx } from "../src/exports/programmeDocx.ts";
import { svgToPng } from "../scripts/svg-to-png.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);
const NOTE = "NOTE-INTERNE-CONFIDENTIELLE";
const withNote = (d: ProjectData): ProjectData => ({ ...d, project: { ...d.project, internalNote: NOTE } });
const text = (bs: Block[]) => bs.map((b) => b.t === "p" ? inlineText(b.inline) : b.t === "ul" ? b.items.map((i) => inlineText(i.inline)).join("\n") : b.t === "table" ? [b.headers.join(" | "), ...b.rows.map((r) => r.map(inlineText).join(" | "))].join("\n") : b.t === "h" || b.t === "title" || b.t === "kicker" ? b.text : b.t === "map" ? b.alt : b.text).join("\n");
const WORK = mkdtempSync(join(tmpdir(), "dossier-"));
const unzip = (f: string, part: string) => execFileSync("unzip", ["-p", f, part], { encoding: "utf8", maxBuffer: 1 << 26 });
const plain = (x: string) => x.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const COPY = "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.";
const NOW = "2026-12-01T10:00:00Z";

describe("G2-18 dossier de conception : modèle", () => {
  it("version concepteur : note interne, alertes et couverture ; version apprenant : aucune des trois (T12)", () => {
    const d = withNote(example());
    const c = text(dossierBlocks(d, "concepteur", NOW)), a = text(dossierBlocks(d, "apprenant", NOW));
    expect(c).toContain(NOTE); expect(c).toContain("Note interne du concepteur"); expect(c).toContain("Couverture prévue");
    expect(a).not.toContain(NOTE); expect(a).not.toContain("Note interne"); expect(a).not.toContain("Alertes de conception"); expect(a).not.toContain("Couverture prévue"); expect(a).not.toContain("Statut du document");
  });

  it("les deux versions portent la carte, sa version textuelle équivalente, le déroulé, les ressources et les évaluations", () => {
    for (const aud of ["concepteur", "apprenant"] as const) {
      const bs = dossierBlocks(example(), aud, NOW);
      const map = bs.find((b) => b.t === "map");
      expect(map && map.t === "map" && map.svg.startsWith("<svg")).toBe(true);
      const t = text(bs);
      for (const h of ["Version textuelle de la carte", "Déroulé pédagogique", "Ressources nécessaires", "Modalités d'évaluation", "Progression pédagogique"]) expect(t, `${aud} : ${h}`).toContain(h);
      expect(t).toContain("Distinguer faits et interprétations");
    }
  });

  it("la carte du document est celle de l'application (même SVG) et son texte alternatif liste les compétences", () => {
    const d = example();
    const m = dossierBlocks(d, "concepteur", NOW).find((b) => b.t === "map")!;
    expect(m.t === "map" && m.svg).toBe(renderSvg(d));
    expect(m.t === "map" && m.alt).toContain("Carte des compétences du projet");
  });

  it("le déroulé indique le format de chaque activité (« à préciser » tant qu'il manque), sans tiret cadratin ni valeur inventée", () => {
    const d = example();
    expect(text(dossierBlocks(d, "concepteur", NOW))).toContain("à préciser");
    const set: ProjectData = { ...d, entities: { ...d.entities, activities: d.entities.activities.map((a) => ({ ...a, format: "groupe" as const })) } };
    const t = text(dossierBlocks(set, "concepteur", NOW));
    expect(t).toContain("Travail en groupe"); expect(t).not.toContain("à préciser");
    for (const aud of ["concepteur", "apprenant"] as const) expect(text(dossierBlocks(set, aud, NOW))).not.toContain("—");
  });

  it("un projet vide ne plante pas : « Non renseigné », jamais une valeur inventée", () => {
    const e = fixtureToAtelier(fixture as unknown as Record<string, unknown>);
    const empty: ProjectData = { ...e, entities: { ...e.entities, nodes: [], objectives: [], grains: [], activities: [], sequences: [], assessments: [], criteria: [], resources: [] }, relations: { ...e.relations, assessmentLinks: [] } };
    const bs = dossierBlocks(empty, "apprenant", NOW);
    expect(text(bs)).toContain("Non renseigné"); expect(bs.some((b) => b.t === "map")).toBe(false);
  });

  it("documentBlocks aiguille vers le bon document", () => {
    const d = example();
    expect(text(documentBlocks(d, {}, "concepteur", NOW))).toContain("version concepteur");
    expect(text(documentBlocks(d, {}, "programme", NOW))).toContain("Programme de formation");
  });
});

describe("G2-18 dossier de conception : fichier Word", () => {
  const files: Record<string, string> = {};
  beforeAll(async () => {
    const d = withNote(example());
    const png = await svgToPng(renderSvg(d), 2);
    const fonts = { regular: new Uint8Array(readFileSync("assets/fonts/manrope/Manrope-Regular.ttf")), bold: new Uint8Array(readFileSync("assets/fonts/manrope/Manrope-Bold.ttf")) };
    for (const aud of ["concepteur", "apprenant"] as const) {
      const out = await buildProgrammeDocx(dossierBlocks(d, aud, NOW), {
        kind: aud, title: d.project.title, draft: false, fonts, map: { png: new Uint8Array(png.png), width: png.width, height: png.height },
        logo: new Uint8Array(readFileSync("public/logo-formaswift.png")), cover: new Uint8Array(readFileSync("assets/charte/modeles/a4_couverture_pedagogie_fond.png")), coverMeta: [`VERSION ${aud.toUpperCase()}  |  1 DÉCEMBRE 2026`, "Public : Managers débutants"],
      });
      files[aud] = join(WORK, `${aud}.docx`); writeFileSync(files[aud]!, out);
    }
  }, 60000);

  it("carte en image avec texte alternatif, version textuelle présente, titres et tableaux natifs", () => {
    for (const aud of ["concepteur", "apprenant"]) {
      const x = unzip(files[aud]!, "word/document.xml");
      expect(execFileSync("unzip", ["-l", files[aud]!], { encoding: "utf8" })).toMatch(/word\/media\/.*\.png/);
      expect(x).toContain("Carte des compétences du projet");
      expect(plain(x)).toContain("Version textuelle de la carte");
      expect(x).toContain('w:val="Title"'); expect(x).toContain('w:val="Heading2"'); expect(x).toContain("<w:tblHeader");
      expect(x).not.toMatch(/<w:i\/>|<w:i /);
    }
  });

  it("note interne présente seulement dans la version concepteur, y compris dans tout le paquet du fichier", () => {
    const all = (f: string) => execFileSync("sh", ["-c", `cd $(mktemp -d) && unzip -qo ${f} && cat word/*.xml`], { encoding: "utf8", maxBuffer: 1 << 26 });
    expect(all(files.concepteur!)).toContain(NOTE);
    expect(all(files.apprenant!)).not.toContain(NOTE);
  });

  it("copyright et pagination en pied de page, page de garde au bon libellé", () => {
    for (const aud of ["concepteur", "apprenant"]) {
      expect(plain(unzip(files[aud]!, "word/footer1.xml"))).toContain(COPY);
      expect(plain(unzip(files[aud]!, "word/document.xml"))).toContain(`DOSSIER DE CONCEPTION, VERSION ${aud.toUpperCase()}`);
    }
  });

  it("rendu LibreOffice : copyright sur chaque page, carte et texte présents, aucune page vide", () => {
    for (const aud of ["concepteur", "apprenant"]) {
      const dir = mkdtempSync(join(tmpdir(), `lo-${aud}-`));
      execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", dir, files[aud]!], { stdio: "ignore", timeout: 120000 });
      const pdf = join(dir, readdirSync(dir).find((f) => f.endsWith(".pdf"))!);
      const pages = execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" }).split("\f").filter((p) => p.trim() !== "");
      expect(pages.length).toBeGreaterThan(2);
      for (const p of pages.slice(1)) expect(p).toContain("Tous droits réservés");
      expect(pages.join("\n").toLowerCase()).toContain("déroulé pédagogique");
      expect(execFileSync("pdfimages", ["-list", pdf], { encoding: "utf8" }).split("\n").length).toBeGreaterThan(4); // fond de couverture, logo, carte
    }
  }, 240000);
});
