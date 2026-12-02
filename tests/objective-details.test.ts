import { describe, expect, it } from "vitest";
import { createProject, documentBlocks, fixtureToAtelier, inlineText, objectiveLevel, programmeBlocks, smartObservations, smartSummary, successToCriterion, updateObjectiveDetails, validateProject, type Block, type ProjectData } from "../src/domain/index.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);
const text = (bs: Block[]) => bs.map((b) => b.t === "p" ? inlineText(b.inline) : b.t === "ul" ? b.items.map((i) => inlineText(i.inline)).join("\n") : b.t === "table" ? [b.headers.join(" | "), ...b.rows.map((r) => r.map(inlineText).join(" | "))].join("\n") : "text" in b ? b.text : "").join("\n");
const first = (d: ProjectData) => d.entities.objectives[0]!;
const detailed = (): ProjectData => {
  const d = example();
  const r = updateObjectiveDetails(d, first(d).id, { conditions: "À partir du récit écrit d'un désaccord", successCriterion: "Au moins 4 faits sur 5 identifiés", bloomLevel: 4, smart: { specific: true, measurable: true, relevant: true } });
  if (!r.ok) throw new Error(r.reason); return r.data;
};

describe("G2-25 précisions d'un objectif : enregistrement", () => {
  it("conditions, critère de réussite, niveau et SMART sont enregistrés, et le projet reste valide", () => {
    const d = detailed(); const o = first(d);
    expect([o.conditions, o.successCriterion, o.bloomLevel, o.smart]).toEqual(["À partir du récit écrit d'un désaccord", "Au moins 4 faits sur 5 identifiés", 4, { specific: true, measurable: true, relevant: true }]);
    expect(validateProject(d).errors).toEqual([]);
  });

  it("un texte vide, un niveau nul ou une case décochée retirent le champ : rien n'est gardé vide", () => {
    const d0 = detailed();
    const r = updateObjectiveDetails(d0, first(d0).id, { conditions: "  ", bloomLevel: null, smart: { specific: false, measurable: false, relevant: false } });
    if (!r.ok) throw new Error(r.reason);
    const o = first(r.data) as Record<string, unknown>;
    expect("conditions" in o).toBe(false); expect("bloomLevel" in o).toBe(false); expect("smart" in o).toBe(false);
    expect(o.successCriterion).toBe("Au moins 4 faits sur 5 identifiés");
  });

  it("refuse un niveau hors de 1 à 6 ou un objectif inconnu, sans rien modifier", () => {
    const d = example();
    expect(updateObjectiveDetails(d, first(d).id, { bloomLevel: 7 }).ok).toBe(false);
    expect(updateObjectiveDetails(d, "inconnu", { conditions: "x" }).ok).toBe(false);
  });

  it("un projet enregistré avant G2-25 (sans ces champs) se relit tel quel ; un projet avec ces champs aussi", () => {
    expect(validateProject(JSON.parse(JSON.stringify(example()))).ok).toBe(true);
    expect(validateProject(JSON.parse(JSON.stringify(detailed()))).ok).toBe(true);
    const bad = JSON.parse(JSON.stringify(detailed())); bad.entities.objectives[0].bloomLevel = 9;
    expect(validateProject(bad).ok).toBe(false);
  });
});

describe("G2-25 niveau de Bloom et vérification SMART", () => {
  it("niveau choisi par le concepteur prioritaire, sinon celui du verbe, sinon rien", () => {
    const d = createProject({ title: "P" });
    const o = { id: "o", label: "Distinguer les faits", nodeIds: [] };
    expect(objectiveLevel(o)?.chosen).toBe(false);
    expect(objectiveLevel({ ...o, bloomLevel: 5 })).toEqual({ level: 5, name: "Évaluer", chosen: true });
    expect(objectiveLevel({ ...o, label: "Zyxer un truc" })).toBeNull();
    void d;
  });

  it("l'atelier constate (critère écrit, durée connue, deux comportements) mais ne juge ni « atteignable » ni « pertinent »", () => {
    const d = detailed(); const obs = smartObservations(d, first(d));
    expect(obs.measurable).toBe("Un critère de réussite est écrit");
    expect(obs.timebound).toContain("2 h 00");
    expect(obs.achievable).toBeNull(); expect(obs.relevant).toBeNull();
    expect(smartObservations(d, { ...first(d), label: "Identifier les faits et reformuler le désaccord", successCriterion: undefined }).specific).toContain("deux comportements");
    expect(smartObservations(d, { ...first(d), successCriterion: undefined }).measurable).toBe("Aucun critère de réussite écrit");
  });

  it("bilan pour les documents : cases cochées et lettres à revoir", () => {
    expect(smartSummary(first(detailed()))).toEqual({ checked: 3, missing: ["atteignable", "temporel"] });
  });
});

describe("G2-25 du critère de réussite au critère d'évaluation", () => {
  it("ajoute le critère à l'évaluation déjà reliée à l'objectif, et refuse un doublon", () => {
    const d = detailed(); const id = first(d).id;
    const before = d.relations.assessmentLinks.find((l) => l.objectiveId === id)!.assessmentId;
    const r = successToCriterion(d, id);
    if (!r.ok) throw new Error(r.reason);
    expect(r.assessmentId).toBe(before); expect(r.created).toBe(false);
    expect(r.data.entities.criteria.filter((c) => c.assessmentId === before).map((c) => c.label)).toContain("Au moins 4 faits sur 5 identifiés");
    expect(successToCriterion(r.data, id).ok).toBe(false);
  });

  it("sans évaluation reliée : en crée une, reliée à l'objectif ; sans critère de réussite : refuse", () => {
    const p = createProject({ title: "P" });
    const withObj = { ...p, entities: { ...p.entities, objectives: [{ id: "o1", label: "Rédiger une note", nodeIds: [], successCriterion: "La note tient en une page" }] } };
    const r = successToCriterion(withObj, "o1");
    if (!r.ok) throw new Error(r.reason);
    expect(r.created).toBe(true);
    expect(r.data.relations.assessmentLinks.some((l) => l.objectiveId === "o1" && l.assessmentId === r.assessmentId)).toBe(true);
    expect(successToCriterion({ ...p, entities: { ...p.entities, objectives: [{ id: "o2", label: "Rédiger", nodeIds: [] }] } }, "o2").ok).toBe(false);
  });
});

describe("G2-25 dans les documents", () => {
  it("syllabus : tableau objectif, conditions, critère, niveau ; « à préciser » tant que ce n'est pas écrit", () => {
    const t = text(programmeBlocks(detailed(), {}, "syllabus"));
    expect(t).toContain("Objectif | Conditions | Critère de réussite | Niveau");
    expect(t).toContain("À partir du récit écrit d'un désaccord | Au moins 4 faits sur 5 identifiés | Marche 4 · Analyser");
    expect(t).toContain("à préciser");
  });

  it("programme public : forme courte, sans conditions ni critère", () => {
    const t = text(programmeBlocks(detailed(), {}, "programme"));
    expect(t).not.toContain("Au moins 4 faits sur 5"); expect(t).not.toContain("À partir du récit écrit");
  });

  it("dossier concepteur : conditions, critère, niveau et bilan SMART ; dossier apprenant : phrase lisible", () => {
    const c = text(documentBlocks(detailed(), {}, "concepteur", "2026-12-02T10:00:00Z"));
    expect(c).toContain("Critère : Au moins 4 faits sur 5 identifiés"); expect(c).toContain("3 sur 5 (à revoir : atteignable, temporel)"); expect(c).toContain("4 · Analyser");
    const a = text(documentBlocks(detailed(), {}, "apprenant", "2026-12-02T10:00:00Z"));
    expect(a).toContain("Dans quelles conditions : À partir du récit écrit d'un désaccord");
    expect(a).toContain("Comment saurez-vous que c'est acquis ? Au moins 4 faits sur 5 identifiés");
    expect(a).not.toContain("SMART");
  });
});
