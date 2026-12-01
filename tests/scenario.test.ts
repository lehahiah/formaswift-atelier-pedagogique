import { describe, expect, it } from "vitest";
import {
  addActivity, addAssessment, addObjective, addCriterion, addSequence, computeCoverage, createProject, deleteActivity, deleteAssessment, deleteSequence, exportJson, fixtureToAtelier, importJson,
  moveActivity, orderedScenario, removeCriterion, renameCriterion, renameSequence, setActivityObjective, setAssessmentActivity, setAssessmentObjective, updateActivity, validateProject, type ProjectData,
} from "../src/domain/index.ts";
import fixture from "../fixtures/T01_fixture.json" with { type: "json" };

const example = (): ProjectData => fixtureToAtelier(fixture as unknown as Record<string, unknown>);
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => { expect(r.ok, JSON.stringify(r)).toBe(true); return r as Extract<T, { ok: true }>; };
const valid = (d: ProjectData) => { const v = validateProject(d); expect(v.errors, JSON.stringify(v.errors)).toEqual([]); };
const titles = (d: ProjectData) => orderedScenario(d).map((s) => [s.sequence.title, s.activities.map((a) => a.title)] as const);
const idOf = (d: ProjectData, title: string) => d.entities.activities.find((a) => a.title === title)!.id;

describe("G2-22 suite : déroulé (séquences, activités, évaluations, critères)", () => {
  it("créer une séquence et une activité : valides, rien d'inventé (durée, format, lieu absents)", () => {
    const base = createProject({ title: "Neuf" });
    const s = ok(addSequence(base, "Découvrir"));
    const a = ok(addActivity(s.data, s.id!, "Accueil"));
    valid(a.data);
    const act = a.data.entities.activities[0]!;
    expect(act).toMatchObject({ title: "Accueil", durationMin: null, objectiveIds: [] });
    expect(act.format).toBeUndefined(); expect(act.location).toBeUndefined();
    expect(addSequence(base, "  ").ok).toBe(false);
    expect(addActivity(base, "inexistante").ok).toBe(false);
  });

  it("mise à jour d'une activité : durée entière positive, format, lieu ; la synchronisation n'existe qu'à distance", () => {
    const d = example(); const id = idOf(d, "Simulation guidée");
    expect(updateActivity(d, id, { durationMin: -5 }).ok).toBe(false);
    expect(updateActivity(d, id, { durationMin: 12.5 }).ok).toBe(false);
    expect(updateActivity(d, id, { title: "   " }).ok).toBe(false);
    expect(updateActivity(d, id, { synchronization: "synchrone" }).ok).toBe(false); // pas à distance
    let r = ok(updateActivity(d, id, { durationMin: 40, format: "situation", location: "distance" }));
    r = ok(updateActivity(r.data, id, { synchronization: "synchrone" }));
    expect(r.data.entities.activities.find((a) => a.id === id)).toMatchObject({ durationMin: 40, format: "situation", location: "distance", synchronization: "synchrone" });
    const back = ok(updateActivity(r.data, id, { location: "presentiel" }));
    expect(back.data.entities.activities.find((a) => a.id === id)!.synchronization).toBeNull(); // quitter la distance efface la synchronisation
    expect(ok(updateActivity(d, id, { durationMin: null })).data.entities.activities.find((a) => a.id === id)!.durationMin).toBeNull();
    valid(back.data);
  });

  it("relier et détacher un objectif ; objectif inconnu refusé", () => {
    const d = example(); const id = idOf(d, "Simulation guidée");
    const o3 = d.entities.objectives[2]!.id;
    const r = ok(setActivityObjective(d, id, o3, true));
    expect(r.data.entities.activities.find((a) => a.id === id)!.objectiveIds).toContain(o3);
    expect(ok(setActivityObjective(r.data, id, o3, false)).data.entities.activities.find((a) => a.id === id)!.objectiveIds).not.toContain(o3);
    expect(setActivityObjective(d, id, "o-inconnu", true).ok).toBe(false);
  });

  it("monter et descendre : dans la séquence, puis au bord elle passe dans la séquence voisine ; identifiants conservés ; refus aux extrémités", () => {
    const d = example();
    expect(titles(d)).toEqual([["Analyser", ["Positionnement et analyse", "Tri de faits et interprétations"]], ["Pratiquer", ["Simulation guidée", "Simulation intégrée et feedback", "Synthèse et plan d’action"]]]);
    const ids = d.entities.activities.map((a) => a.id).sort();
    const down = ok(moveActivity(d, idOf(d, "Positionnement et analyse"), 1));
    expect(titles(down.data)[0]![1]).toEqual(["Tri de faits et interprétations", "Positionnement et analyse"]);
    const cross = ok(moveActivity(down.data, idOf(d, "Positionnement et analyse"), 1)); // dernière de la séquence 1 : passe au début de la séquence 2
    expect(titles(cross.data)).toEqual([["Analyser", ["Tri de faits et interprétations"]], ["Pratiquer", ["Positionnement et analyse", "Simulation guidée", "Simulation intégrée et feedback", "Synthèse et plan d’action"]]]);
    const up = ok(moveActivity(cross.data, idOf(d, "Positionnement et analyse"), -1)); // première de la séquence 2 : revient à la fin de la séquence 1
    expect(titles(up.data)[0]![1]).toEqual(["Tri de faits et interprétations", "Positionnement et analyse"]);
    expect(up.data.entities.activities.map((a) => a.id).sort()).toEqual(ids);
    expect(moveActivity(d, idOf(d, "Positionnement et analyse"), -1).ok).toBe(false);
    expect(moveActivity(d, idOf(d, "Synthèse et plan d’action"), 1).ok).toBe(false);
    valid(cross.data);
  });

  it("supprimer une activité : références nettoyées, l'évaluation qui la suivait devient autonome (jamais supprimée), objectifs intacts", () => {
    const d = example(); const id = idOf(d, "Tri de faits et interprétations");
    const withEdge: ProjectData = { ...d, relations: { ...d.relations, pathEdges: [{ id: "pe1", variantId: d.entities.variants[0]!.id, sourceActivityId: idOf(d, "Positionnement et analyse"), targetActivityId: id }] } };
    const r = ok(deleteActivity(withEdge, id));
    expect(r.detachedAssessmentIds).toHaveLength(1);
    expect(r.data.entities.assessments).toHaveLength(d.entities.assessments.length);
    expect(r.data.entities.assessments.find((a) => a.id === r.detachedAssessmentIds![0])!.activityIds).toEqual([]);
    expect(r.data.relations.pathEdges).toEqual([]);
    expect(r.data.entities.objectives).toEqual(d.entities.objectives);
    expect(r.data.entities.activities.some((a) => a.id === id)).toBe(false);
    valid(r.data);
    expect(deleteActivity(d, "inconnue").ok).toBe(false);
  });

  it("supprimer une séquence : refusé tant qu'elle contient des activités ; renommer", () => {
    const d = example(); const s1 = d.entities.sequences[0]!.id;
    const refused = deleteSequence(d, s1);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toContain("2 activité(s)");
    const empty = ok(addSequence(d, "Vide"));
    expect(ok(deleteSequence(empty.data, empty.id!)).data.entities.sequences).toHaveLength(d.entities.sequences.length);
    expect(ok(renameSequence(d, s1, "Comprendre")).data.entities.sequences[0]!.title).toBe("Comprendre");
    expect(renameSequence(d, s1, " ").ok).toBe(false);
  });

  it("évaluation : suit une activité ou reste autonome ; objectifs jugés ; critères ; la couverture suit", () => {
    let d = ok(addSequence(createProject({ title: "Éval" }), "S")).data;
    d = ok(addObjective(d, "Distinguer des faits", [])).data;
    const sid = d.entities.sequences[0]!.id; const oid = d.entities.objectives[0]!.id;
    d = ok(addActivity(d, sid, "Tri")).data;
    const aid = d.entities.activities[0]!.id;
    d = ok(setActivityObjective(d, aid, oid, true)).data;
    expect(computeCoverage(d).assessments.numerator).toBe(0);
    const e = ok(addAssessment(d, aid)); d = e.data;
    d = ok(setAssessmentObjective(d, e.id!, oid, true)).data;
    expect(computeCoverage(d).assessments.numerator).toBe(1); // évaluation prévue pour l'objectif
    expect(computeCoverage(d).criteria.numerator).toBe(0);    // mais sans critère
    const c = ok(addCriterion(d, e.id!, "Classe les faits")); d = c.data;
    expect(d.relations.assessmentLinks[0]!.criterionIds).toEqual([c.id]); // le critère juge les objectifs déjà reliés
    expect(computeCoverage(d).criteria.numerator).toBe(1);
    expect(ok(renameCriterion(d, c.id!, "Classe les faits sans intention")).data.entities.criteria[0]!.label).toBe("Classe les faits sans intention");
    expect(addCriterion(d, e.id!, " ").ok).toBe(false);
    valid(d);
    d = ok(setAssessmentActivity(d, e.id!, null)).data; // autonome
    expect(d.entities.assessments[0]!.activityIds).toEqual([]);
    d = ok(removeCriterion(d, c.id!)).data;
    expect(d.relations.assessmentLinks[0]!.criterionIds).toEqual([]);
    expect(computeCoverage(d).criteria.numerator).toBe(0);
    d = ok(deleteAssessment(d, e.id!)).data;
    expect(d.entities.assessments).toEqual([]); expect(d.relations.assessmentLinks).toEqual([]); expect(d.entities.criteria).toEqual([]);
    expect(d.entities.objectives).toHaveLength(1); // les objectifs ne sont jamais touchés
    valid(d);
  });

  it("le format de l'activité fait le tour de l'export JSON (somme de contrôle)", async () => {
    const d = ok(updateActivity(example(), idOf(example(), "Simulation guidée"), { format: "groupe" })).data;
    const back = await importJson(await exportJson(d));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.data.entities.activities.find((a) => a.title === "Simulation guidée")!.format).toBe("groupe");
  });
});
