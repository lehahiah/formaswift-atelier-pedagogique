import { describe, expect, it, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixtureToAtelier, programmeBlocks, type DocKind, type ProjectData } from "../src/domain/index.ts";
import { buildProgrammeDocx } from "../src/exports/programmeDocx.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const WORK = mkdtempSync(join(tmpdir(), "prog-docx-"));
const unzip = (f: string, part: string) => execFileSync("unzip", ["-p", f, part], { encoding: "utf8", maxBuffer: 1 << 26 });
const plain = (x: string) => x.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);
const withOffer = (d: ProjectData, offer: object): ProjectData => ({ ...d, project: { ...d.project, offer } });
const FILLED = { prerequisites: "Aucun", recognition: "attestation", financing: "Plan de développement", price: "1 200 € HT", accessDelay: "15 jours", sanction: "Attestation", modalitiesText: "Présentiel", methodsText: "Apports", trainers: "A. Bernard", schedule: "9 h", groupSize: "6 à 12", results: "4,6/5", updatedOn: "2026-12-01", refPedagogical: "A", refAdministrative: "B" };
const fonts = () => ({ regular: new Uint8Array(readFileSync("assets/fonts/manrope/Manrope-Regular.ttf")), bold: new Uint8Array(readFileSync("assets/fonts/manrope/Manrope-Bold.ttf")) });
const logo = () => new Uint8Array(readFileSync("public/logo-formaswift.png"));
const cover = () => new Uint8Array(readFileSync("assets/charte/modeles/a4_couverture_pedagogie_fond.png"));
const COPY = "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.";

async function make(name: string, d: ProjectData, kind: DocKind, draft: boolean, org = {}) {
  const out = await buildProgrammeDocx(programmeBlocks(d, org, kind), { kind, title: d.project.title, draft, fonts: fonts(), logo: logo(), cover: cover(), coverMeta: ["1 DÉCEMBRE 2026", "Public : Managers débutants"] });
  const f = join(WORK, `${name}.docx`); writeFileSync(f, out); return f;
}

describe("G2-18 export Word du programme et du syllabus", () => {
  let draft = "", final = "", syl = "";
  beforeAll(async () => {
    draft = await make("brouillon", example(), "programme", true);
    final = await make("diffusion", withOffer(example(), FILLED), "programme", false, { name: "Cabinet Exemple", author: "Alex Martin", contact: "Camille Martin, 04 00 00 00 00", handicap: "Référent handicap", rules: "Règlement remis avant l'inscription" });
    syl = await make("syllabus", withOffer(example(), FILLED), "syllabus", false);
  });

  it("brouillon : bandeau BROUILLON et encadrés « À compléter » ; diffusion : ni l'un ni l'autre", () => {
    const d = plain(unzip(draft, "word/document.xml")); const f = plain(unzip(final, "word/document.xml"));
    expect(d).toContain("BROUILLON"); expect(d).toContain("À compléter : tarif");
    expect(f).not.toContain("BROUILLON"); expect(f).not.toContain("À compléter");
    expect(f).toContain("1 200 € HT"); expect(f).toContain("Camille Martin, 04 00 00 00 00");
  });

  it("« Établi par » dans l'en-tête de chaque page quand il est fourni, absent sinon", async () => {
    const d = example();
    const out = await buildProgrammeDocx(programmeBlocks(d, { name: "Cabinet Exemple", author: "Alex Martin" }, "programme"), { kind: "programme", title: d.project.title, draft: true, fonts: fonts(), establishedBy: "Cabinet Exemple, Alex Martin" });
    const f = join(WORK, "etabli.docx"); writeFileSync(f, out);
    expect(plain(unzip(f, "word/header1.xml"))).toContain("Établi par Cabinet Exemple, Alex Martin");
    expect(plain(unzip(draft, "word/header1.xml"))).not.toContain("Établi par");
  });

  it("titres natifs (Titre et Titre 2), tableaux natifs à en-tête répété, aucune italique", () => {
    const x = unzip(syl, "word/document.xml");
    expect(x).toContain('w:val="Title"'); expect((x.match(/w:val="Heading2"/g) ?? []).length).toBeGreaterThan(5);
    expect((x.match(/<w:tbl>/g) ?? []).length).toBe(2);
    expect((x.match(/<w:tblHeader/g) ?? []).length).toBe(2);
    expect(x).not.toMatch(/<w:i\/>|<w:i /);
    expect(x).toContain("Marche 4 · Analyser");
  });

  it("copyright et numéro de page en pied de page, logo et intitulé en en-tête, polices Manrope intégrées, langue française", () => {
    for (const f of [draft, final, syl]) {
      const foot = unzip(f, "word/footer1.xml");
      expect(plain(foot)).toContain(COPY); expect(foot).toContain("PAGE"); expect(foot).toContain("NUMPAGES");
      expect(plain(unzip(f, "word/header1.xml"))).toContain("Gérer un désaccord professionnel");
      expect(unzip(f, "word/header1.xml")).toContain("<w:drawing>");
      expect(execFileSync("unzip", ["-l", f], { encoding: "utf8" })).toContain("word/fonts/");
      expect(unzip(f, "word/styles.xml")).toContain('w:val="fr-FR"');
    }
  });

  it("charte : le rose ne sert jamais de couleur de texte", () => {
    for (const f of [draft, final, syl]) {
      const x = unzip(f, "word/document.xml");
      expect(x).not.toMatch(/<w:color w:val="F497AB"/i);
      expect(x).not.toMatch(/<w:color w:val="00B6A3"/i);
    }
  });

  it("page de garde : fond officiel, type de document, titre, date, public et copyright ; aucune page de garde sans fond fourni", async () => {
    for (const f of [draft, final, syl]) {
      const x = unzip(f, "word/document.xml");
      expect(plain(x)).toContain(f === syl ? "SYLLABUS" : "PROGRAMME DE FORMATION");
      expect(plain(x)).toContain("1 DÉCEMBRE 2026"); expect(plain(x)).toContain("Public : Managers débutants");
      expect(x).toContain(COPY); // texte alternatif du fond de couverture, qui porte la mention de copyright dans l'image
      expect((execFileSync("unzip", ["-l", f], { encoding: "utf8" }).match(/word\/media\/[^\s]+/g) ?? []).length).toBeGreaterThanOrEqual(2); // fond et logo
    }
    const d = withOffer(example(), FILLED);
    const noCover = join(WORK, "sans-garde.docx");
    writeFileSync(noCover, await buildProgrammeDocx(programmeBlocks(d, {}, "programme"), { kind: "programme", title: d.project.title, draft: false }));
    expect(plain(unzip(noCover, "word/document.xml"))).not.toContain("1 DÉCEMBRE 2026");
    expect((unzip(noCover, "word/document.xml").match(/<w:sectPr/g) ?? []).length).toBe(1);
  });

  it.runIf(existsSync("/usr/bin/soffice"))("rendu LibreOffice : copyright en pied de chaque page, texte du programme présent, aucune page vide", () => {
    for (const f of [draft, final]) {
      execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", WORK, f], { stdio: "ignore", timeout: 120000 });
      const pdf = f.replace(/\.docx$/, ".pdf");
      const t = execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" });
      const pages = (t.match(/\f/g) ?? []).length;
      expect(pages).toBeGreaterThanOrEqual(1);
      expect((t.match(/© 2026 FormaSwift, www\.formaswift\.com\. Tous droits réservés\./g) ?? []).length).toBe(pages - 1); // pieds de page ; la page de garde la porte dans son fond
      expect(t).toContain("Gérer un désaccord professionnel"); expect(t).toContain("Distinguer faits et interprétations");
      expect(t.split("\f")[0]).toContain("PROGRAMME DE FORMATION"); expect(t.split("\f")[0]).toContain("1 DÉCEMBRE 2026"); // page de garde en première page
      for (const page of t.split("\f").slice(0, pages)) expect(page.replace(/\s/g, "").length).toBeGreaterThan(80);
    }
  }, 240000);
});
