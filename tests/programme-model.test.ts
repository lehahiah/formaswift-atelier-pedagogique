import { describe, expect, it } from "vitest";
import { blocksGaps, createProject, documentBlocks, establishedByText, fixtureToAtelier, inlineText, programmeBlocks, programmeMentions, type Block, type ProjectData } from "../src/domain/index.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);
const withOffer = (d: ProjectData, offer: NonNullable<ProjectData["project"]["offer"]>): ProjectData => ({ ...d, project: { ...d.project, offer: { ...(d.project.offer ?? {}), ...offer } } });
const text = (bs: Block[]) => bs.map((b) => b.t === "p" ? inlineText(b.inline) : b.t === "ul" ? b.items.map((i) => inlineText(i.inline)).join("\n") : b.t === "table" ? [b.headers.join(" | "), ...b.rows.map((r) => r.map(inlineText).join(" | "))].join("\n") : "text" in b ? b.text : "").join("\n");
const FILLED = { prerequisites: "Aucun", recognition: "attestation" as const, financing: "Plan de développement", price: "1 200 € HT", accessDelay: "15 jours", sanction: "Attestation", modalitiesText: "Présentiel", methodsText: "Apports", trainers: "A. Bernard", schedule: "9 h", groupSize: "6 à 12", results: "4,6/5", updatedOn: "2026-12-01", refPedagogical: "A", refAdministrative: "B" };
const ORG = { name: "Cabinet Exemple", author: "Alex Martin", contact: "C", handicap: "H", rules: "R" };

describe("G2-18 modèle du document (programme et syllabus)", () => {
  it("un projet vide : toutes les mentions de contenu sont des « À compléter », jamais une valeur inventée", () => {
    const g = blocksGaps(programmeBlocks(createProject({ title: "Vide" }), {}, "programme")).map((x) => x.field);
    for (const f of ["offer.prerequisites", "objectives", "content", "offer.durationText", "offer.modalitiesText", "offer.methodsText", "offer.evaluationText", "offer.sanction", "offer.recognition", "offer.financing", "offer.price", "offer.accessDelay", "org.contact", "org.handicap", "offer.trainers", "org.rules", "offer.results", "offer.updatedOn"]) expect(g, f).toContain(f);
  });

  it("l'exemple T01 : objectifs, contenu, durée, évaluation viennent du projet ; le reste est à compléter", () => {
    const bs = programmeBlocks(example(), {}, "programme");
    const t = text(bs);
    expect(t).toContain("Distinguer faits et interprétations");
    expect(t).toContain("Analyser : Positionnement et analyse (20 min)");
    expect(t).toContain("Durée : 2 h 00.");
    expect(t).toContain("Classe les faits sans attribuer d’intention");
    const g = blocksGaps(bs).map((x) => x.field);
    expect(g).toContain("offer.price"); expect(g).toContain("offer.modalitiesText");
    expect(g).not.toContain("objectives"); expect(g).not.toContain("offer.durationText");
  });

  it("tout renseigné : plus aucun encadré, mentions et document concordent", () => {
    const d = withOffer(example(), FILLED);
    expect(blocksGaps(programmeBlocks(d, ORG, "programme"))).toEqual([]);
    expect(programmeMentions(d, ORG).every((m) => m.state === "ok")).toBe(true);
  });

  it("les encadrés du document correspondent aux mentions manquantes (même source de vérité)", () => {
    const d = withOffer(example(), { price: "1 200 € HT", prerequisites: "Aucun" });
    const gaps = new Set(blocksGaps(programmeBlocks(d, {}, "programme")).map((x) => x.field));
    for (const m of programmeMentions(d, {})) if (m.field && m.state === "missing" && m.n !== 3) expect(gaps.has(m.field === "offer.certification" ? "offer.recognition" : m.field), `mention ${m.n} ${m.field}`).toBe(true);
    expect(gaps.has("offer.price")).toBe(false);
  });

  it("syllabus : marche de Bloom, plan développé avec format, alignement ; le programme n'a ni l'un ni l'autre", () => {
    const syl = text(programmeBlocks(example(), {}, "syllabus"));
    expect(syl).toContain("Marche 4 · Analyser");
    expect(syl).toContain("Séquence | Activité | Format | Durée");
    expect(syl).toContain("Alignement objectifs, activités, évaluations");
    expect(syl).toContain("Référents");
    const prog = text(programmeBlocks(example(), {}, "programme"));
    expect(prog).not.toContain("Marche 4"); expect(prog).not.toContain("Alignement");
    expect(prog).toContain("Reconnaissance délivrée");
  });

  it("textes sur plusieurs lignes : retours à la ligne conservés ; aucun tiret cadratin produit", () => {
    const d = withOffer(example(), { ...FILLED, trainers: "Alex Bernard, titre\nJo Petit, diplôme" });
    const bs = programmeBlocks(d, ORG, "programme");
    const p = bs.find((b) => b.t === "p" && inlineText(b.inline).includes("Alex Bernard"))!;
    expect(p.t === "p" && p.inline.some((x) => x.t === "br")).toBe(true);
    for (const kind of ["programme", "syllabus"] as const) expect(text(programmeBlocks(d, ORG, kind))).not.toContain("—");
  });

  it("le copyright est le dernier bloc", () => {
    const bs = programmeBlocks(example(), {}, "programme");
    expect(bs[bs.length - 1]).toEqual({ t: "foot", text: "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés." });
  });
});

describe("G2-18 « Établi par » : la structure et la personne qui réalisent le document", () => {
  it("figure sous le titre des quatre documents quand la fiche est renseignée, jamais FormaSwift par défaut", () => {
    for (const k of ["programme", "syllabus", "concepteur", "apprenant"] as const) {
      const bs = documentBlocks(example(), ORG, k, "2026-12-01T10:00:00Z");
      expect(text(bs), k).toContain("Établi par : Cabinet Exemple, Alex Martin");
    }
  });

  it("fiche vide : deux encadrés « À compléter » cliquables (structure, personne), dans chaque document", () => {
    for (const k of ["programme", "syllabus", "concepteur", "apprenant"] as const) {
      const g = blocksGaps(documentBlocks(example(), {}, k, "2026-12-01T10:00:00Z")).map((x) => x.field);
      expect(g, k).toContain("org.name"); expect(g, k).toContain("org.author");
    }
  });

  it("texte court pour en-têtes et page de garde", () => {
    expect(establishedByText({ name: " Cabinet Exemple ", author: "Alex Martin" })).toBe("Cabinet Exemple, Alex Martin");
    expect(establishedByText({ name: "Cabinet Exemple" })).toBe("Cabinet Exemple");
    expect(establishedByText({})).toBe("");
  });
});
