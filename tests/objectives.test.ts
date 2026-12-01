import { describe, expect, it } from "vitest";
import {
  addGrain, addObjective, adviseObjective, canonicalize, computeCoverage, deleteGrain, deleteObjective, previewDeleteGrain, previewDeleteObjective,
  renameGrain, renameObjective, setGrainIndicativeDuration, setGrainObjective, setObjectiveNode, validateProject, createProject,
} from "../src/domain/index.ts";
import { addNode } from "../src/domain/mindmap/model.ts";
import { t01 } from "./helpers.ts";

const ok = <T extends { ok: boolean }>(r: T) => { expect(r.ok, (r as any).reason).toBe(true); return (r as any).data; };
const codes = (d: any) => { const r = validateProject(d); return [...r.errors, ...r.warnings].map((i) => i.code); };

describe("G2-05 T01 : liens explicites objectifs, compétences et grains", () => {
  it("les trois objectifs sont liés chacun à une compétence, couverture 3/3 par activités et évaluations", () => {
    const d = t01();
    expect(d.entities.objectives.map((o) => [o.label, o.nodeIds.length])).toEqual([["Distinguer faits et interprétations", 1], ["Reformuler un désaccord sans jugement", 1], ["Proposer une action de suivi vérifiable", 1]]);
    const c = computeCoverage(d);
    expect(c.activities).toEqual({ numerator: 3, denominator: 3, value: 1 });
    expect(c.assessments).toEqual({ numerator: 3, denominator: 3, value: 1 });
    expect(d.entities.grains.map((g) => g.objectiveIds)).toEqual([["o1"], ["o2"], ["o3"]]);
  });
});

describe("G2-05 objectifs", () => {
  it("création vide et valide, liée à plusieurs compétences, sans doublon de lien", () => {
    let d = ok(addNode(createProject({ title: "P" }, (p) => `${p}-1`), null, "Racine", "c1"));
    d = ok(addNode(d, "c1", "Faits", "c2"));
    d = ok(addObjective(d, "  Distinguer faits et opinions ", ["c1", "c2", "c2"], "o1"));
    expect(d.entities.objectives).toEqual([{ id: "o1", label: "Distinguer faits et opinions", nodeIds: ["c1", "c2"] }]);
    expect(validateProject(d).ok).toBe(true);
  });

  it("refus : intitulé vide, compétence inconnue, identifiant déjà pris ; source intacte", () => {
    const d = t01(); const snap = canonicalize(d);
    expect(addObjective(d, " ").ok).toBe(false);
    expect(addObjective(d, "x", ["zz"]).ok).toBe(false);
    expect(addObjective(d, "x", [], "o1").ok).toBe(false);
    expect(renameObjective(d, "zz", "x").ok).toBe(false);
    expect(setObjectiveNode(d, "o1", "zz", true).ok).toBe(false);
    expect(canonicalize(d)).toBe(snap);
  });

  it("renommer garde l'identifiant et tous les liens", () => {
    const d = ok(renameObjective(t01(), "o2", "Reformuler avec neutralité"));
    expect(d.entities.objectives[1]).toEqual({ id: "o2", label: "Reformuler avec neutralité", nodeIds: ["c3"] });
    expect(d.entities.activities.find((a: any) => a.id === "a3").objectiveIds).toEqual(["o2"]);
  });

  it("lier et délier une compétence : plusieurs compétences possibles, aucune aussi (alerte non bloquante)", () => {
    let d = ok(setObjectiveNode(t01(), "o1", "c3", true));
    expect(d.entities.objectives[0].nodeIds).toEqual(["c2", "c3"]);
    d = ok(setObjectiveNode(d, "o1", "c2", false));
    d = ok(setObjectiveNode(d, "o1", "c3", false));
    expect(d.entities.objectives[0].nodeIds).toEqual([]);
    const r = validateProject(d);
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.code)).toContain("OBJECTIF_SANS_COMPETENCE");
  });

  it("suppression : aperçu des dépendants, refus sans confirmation, liens détachés, rien d'autre n'est supprimé", () => {
    const d = t01();
    const p = previewDeleteObjective(d, "o2");
    expect(p).toMatchObject({ grainIds: ["g2"], activityIds: ["a3", "a4"], assessmentIds: ["e2"], hasDependents: true });
    const refused = deleteObjective(d, "o2");
    expect(refused.ok).toBe(false);
    const next = ok(deleteObjective(d, "o2", { confirmed: true }));
    expect(next.entities.objectives.map((o: any) => o.id)).toEqual(["o1", "o3"]);
    expect(next.entities.grains.map((g: any) => [g.id, g.objectiveIds])).toEqual([["g1", ["o1"]], ["g2", []], ["g3", ["o3"]]]);
    expect(next.entities.activities.map((a: any) => a.id)).toEqual(["a1", "a2", "a3", "a4", "a5"]); // activités conservées
    expect(next.entities.activities.find((a: any) => a.id === "a4").objectiveIds).toEqual(["o3"]);
    expect(next.entities.assessments.map((e: any) => e.id)).toEqual(["e1", "e2"]);
    expect(next.relations.assessmentLinks.some((l: any) => l.objectiveId === "o2")).toBe(false);
    expect(validateProject(next).ok).toBe(true);
    expect(codes(next)).toContain("GRAIN_SANS_OBJECTIF");
  });

  it("supprimer un objectif sans dépendant : immédiat", () => {
    const d = ok(addObjective(t01(), "Nouvel objectif isolé", ["c2"], "o9"));
    expect(previewDeleteObjective(d, "o9").hasDependents).toBe(false);
    expect(deleteObjective(d, "o9").ok).toBe(true);
  });
});

describe("G2-05 grains", () => {
  it("un grain peut servir plusieurs objectifs ; durée indicative facultative jamais comptée dans la durée", () => {
    let d = ok(setGrainObjective(t01(), "g1", "o2", true));
    expect(d.entities.grains[0].objectiveIds).toEqual(["o1", "o2"]);
    d = ok(setGrainIndicativeDuration(d, "g1", 600));
    expect(d.entities.grains[0].indicativeDurationMin).toBe(600);
    expect(computeCoverage(d).activities.numerator).toBe(3);
    expect(setGrainIndicativeDuration(d, "g1", -1).ok).toBe(false);
    expect(setGrainIndicativeDuration(d, "g1", 1.5).ok).toBe(false);
    expect(ok(setGrainIndicativeDuration(d, "g1", null)).entities.grains[0].indicativeDurationMin).toBeNull();
  });

  it("création, renommage, déliaison ; grain sans objectif signalé", () => {
    let d = ok(addGrain(t01(), "Trier faits et opinions", ["o1"], "g9"));
    d = ok(renameGrain(d, "g9", "Trier faits et opinions (version courte)"));
    expect(d.entities.grains.at(-1)).toEqual({ id: "g9", title: "Trier faits et opinions (version courte)", objectiveIds: ["o1"] });
    d = ok(setGrainObjective(d, "g9", "o1", false));
    expect(codes(d)).toContain("GRAIN_SANS_OBJECTIF");
    expect(addGrain(d, " ").ok).toBe(false);
    expect(addGrain(d, "x", ["zz"]).ok).toBe(false);
  });

  it("suppression d'un grain utilisé : confirmation, détaché des séquences qui restent", () => {
    const d = t01();
    expect(previewDeleteGrain(d, "g2")).toEqual({ grainId: "g2", sequenceIds: ["s2"], hasDependents: true });
    expect(deleteGrain(d, "g2").ok).toBe(false);
    const next = ok(deleteGrain(d, "g2", { confirmed: true }));
    expect(next.entities.sequences.find((s: any) => s.id === "s2").grainIds).toEqual(["g3"]);
    expect(next.entities.sequences).toHaveLength(2);
    expect(validateProject(next).ok).toBe(true);
  });
});

describe("G2-05 suggestions explicables et facultatives", () => {
  it("verbe peu observable : conseil avec la raison et des verbes d'action", () => {
    const a = adviseObjective("Comprendre la communication non violente");
    expect(a.map((x) => x.code)).toEqual(["OBJECTIF_VAGUE"]);
    expect(a[0]!.reason).toContain("comprendre");
    expect(a[0]!.verbs).toContain("identifier");
  });

  it("deux actions reliées par « et » : découpage proposé, explication des verbes repérés", () => {
    const a = adviseObjective("Identifier les faits et reformuler le désaccord sans jugement");
    expect(a.map((x) => x.code)).toEqual(["OBJECTIF_MULTIPLE"]);
    expect(a[0]!.split).toEqual(["Identifier les faits", "Reformuler le désaccord sans jugement"]);
    expect(a[0]!.reason).toContain("Identifier, reformuler");
  });

  it("pas de faux positif : « et » dans un complément, objectif bien formé, objectifs de T01", () => {
    expect(adviseObjective("Proposer une action de suivi précise et vérifiable")).toEqual([]);
    expect(adviseObjective("Rédiger un compte rendu clair et concis")).toEqual([]);
    for (const o of t01().entities.objectives) expect(adviseObjective(o.label), o.label).toEqual([]);
  });

  it("intitulé très court : précision demandée ; vide : aucun conseil", () => {
    expect(adviseObjective("Négocier").map((x) => x.code)).toEqual(["OBJECTIF_TROP_COURT"]);
    expect(adviseObjective("   ")).toEqual([]);
  });

  it("les conseils ne bloquent jamais : un objectif vague se crée et se valide", () => {
    const d = ok(addObjective(t01(), "Comprendre la communication", ["c2"], "o9"));
    expect(validateProject(d).ok).toBe(true);
  });
});
