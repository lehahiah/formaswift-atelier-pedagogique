import { describe, expect, it } from "vitest";
import { computeCoverage, computeDuration, computeResources, validateProject } from "../../spikes/data-model/src/index.ts";
import { dropCriteriaOf, fixtureRaw, t01 } from "../helpers.ts";

const codes = (r: ReturnType<typeof validateProject>) => [...r.errors, ...r.warnings].map((i) => i.code);

describe("G1-01 T01 : import et contrôles", () => {
  it("la fixture normalisée est valide et sans avertissement", () => {
    const r = validateProject(t01());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("durée totale = 120 min (somme des 5 activités), complète", () => {
    const d = computeDuration(t01());
    expect(d.totalMin).toBe(120);
    expect(d.complete).toBe(true);
    expect(d.bySequence).toEqual({ s1: { totalMin: 45, complete: true }, s2: { totalMin: 75, complete: true } });
    expect(d.totalMin).toBe(fixtureRaw().expected.durationMin);
  });

  it("couverture 3/3 par activités, évaluations et critères", () => {
    const c = computeCoverage(t01());
    for (const k of ["activities", "assessments", "criteria"] as const) expect(c[k]).toEqual({ numerator: 3, denominator: 3, value: 1 });
    expect(c.activities.numerator).toBe(fixtureRaw().expected.objectiveCoverage);
  });

  it("ressources distinctes = 2 (R04) et o2 est couvert par a3 et a4 sans double comptage", () => {
    const r = computeResources(t01());
    expect(r.distinctUsed).toBe(2);
    expect(r.usages.find((u) => u.resourceId === "r1")!.activityIds).toEqual(["a1", "a2", "a3"]);
    expect(computeCoverage(t01()).byObjective.o2!.activityIds).toEqual(["a3", "a4"]);
  });

  it("les deux formes de critères de la fixture deviennent 3 entités Criterion rattachées", () => {
    const d = t01();
    expect(d.entities.criteria.map((k) => k.id)).toEqual(["e1-k1", "e2-k1", "e2-k2"]);
    expect(d.entities.criteria.map((k) => k.assessmentId)).toEqual(["e1", "e2", "e2"]);
  });
});

describe("G1-01 détection de données invalides (T08)", () => {
  it("refuse un identifiant en double", () => {
    const d = t01();
    d.entities.activities.push({ ...d.entities.activities[0]! });
    expect(codes(validateProject(d))).toContain("ID_DOUBLON");
  });

  it("refuse une référence orpheline (objectif d'activité)", () => {
    const d = t01();
    d.entities.activities[0]!.objectiveIds.push("o99");
    const r = validateProject(d);
    expect(r.ok).toBe(false);
    expect(codes(r)).toContain("REFERENCE_ORPHELINE");
  });

  it.each([
    ["séquence d'une activité", (d: any) => (d.entities.activities[0].sequenceId = "s99")],
    ["ressource d'une activité", (d: any) => d.entities.activities[0].resourceIds.push("r99")],
    ["grain d'une séquence", (d: any) => d.entities.sequences[0].grainIds.push("g99")],
    ["nœud d'une relation", (d: any) => (d.relations.nodeRelations[0].targetId = "c99")],
    ["activité d'une évaluation", (d: any) => (d.entities.assessments[0].activityIds = ["a99"])],
    ["évaluation d'un critère", (d: any) => (d.entities.criteria[0].assessmentId = "e99")],
  ])("refuse une orpheline : %s", (_n, mutate) => {
    const d: any = t01();
    mutate(d);
    expect(codes(validateProject(d))).toContain("REFERENCE_ORPHELINE");
  });

  it("refuse un cycle de décomposition et nomme le chemin", () => {
    const d = t01();
    d.relations.nodeRelations.push({ sourceId: "c2", targetId: "c1", type: "decompose" });
    const r = validateProject(d);
    expect(codes(r)).toContain("CYCLE");
    expect(r.errors.find((e) => e.code === "CYCLE")!.message).toMatch(/c1.*c2.*c1|c2.*c1.*c2/);
  });

  it("refuse une auto-boucle et un cycle de dépendance", () => {
    const d = t01();
    d.relations.nodeRelations.push({ sourceId: "c2", targetId: "c2", type: "decompose" });
    d.relations.nodeRelations.push({ sourceId: "c2", targetId: "c3", type: "requires" }, { sourceId: "c3", targetId: "c2", type: "requires" });
    expect(codes(validateProject(d))).toEqual(expect.arrayContaining(["AUTO_BOUCLE", "CYCLE"]));
  });

  it("refuse une durée négative ou non entière (structure)", () => {
    for (const bad of [-5, 12.5]) {
      const d = t01();
      d.entities.activities[0]!.durationMin = bad;
      expect(codes(validateProject(d))).toContain("STRUCTURE_INVALIDE");
    }
  });

  it("refuse une structure invalide sans lever d'exception", () => {
    for (const bad of [null, 42, "x", {}, { project: {} }]) expect(validateProject(bad).ok).toBe(false);
  });

  it("une collision d'identifiant entre collections est signalée en avertissement (K11)", () => {
    const d = t01();
    d.entities.resources[0]!.id = "a1";
    d.entities.activities[0]!.resourceIds = ["a1"];
    d.entities.activities[1]!.resourceIds = ["a1"];
    d.entities.activities[2]!.resourceIds = ["a1", "r2"];
    expect(validateProject(d).warnings.map((w) => w.code)).toContain("ID_COLLISION_INTER_COLLECTIONS");
  });
});

describe("G1-01 calculs de durée", () => {
  it("T07 : évaluation intégrée à une activité de 30 min = 30 min, pas 60", () => {
    const d = t01();
    d.entities.activities = [{ id: "a1", sequenceId: "s1", title: "Obs", durationMin: 30, objectiveIds: ["o1"], resourceIds: [] }];
    d.entities.sequences = [{ id: "s1", variantId: "v1", title: "S", grainIds: ["g1"] }];
    d.entities.criteria = [];
    d.entities.assessments = [{ id: "e1", variantId: "v1", activityIds: ["a1"], durationMin: 30 }];
    d.relations.assessmentLinks = [{ assessmentId: "e1", objectiveId: "o1", criterionIds: [] }];
    expect(computeDuration(d).totalMin).toBe(30);
  });

  it("une évaluation autonome planifiée compte une fois", () => {
    const d = t01();
    d.entities.assessments.push({ id: "e3", variantId: "v1", activityIds: [], durationMin: 15 });
    d.relations.assessmentLinks.push({ assessmentId: "e3", objectiveId: "o1", criterionIds: [] });
    expect(computeDuration(d).totalMin).toBe(135);
  });

  it("durée inconnue : jamais zéro implicite, total partiel signalé (R03)", () => {
    const d = t01();
    d.entities.activities[0]!.durationMin = null;
    const dur = computeDuration(d);
    expect(dur.totalMin).toBe(100);
    expect(dur.complete).toBe(false);
    expect(dur.unknownActivityIds).toEqual(["a1"]);
    expect(validateProject(d).warnings.map((w) => w.code)).toContain("DUREE_INCONNUE");
  });

  it("durée nulle (0) : acceptée mais signalée", () => {
    const d = t01();
    d.entities.activities[4]!.durationMin = 0;
    const r = validateProject(d);
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.code)).toContain("DUREE_NULLE");
    expect(computeDuration(d).totalMin).toBe(110);
  });

  it("la durée indicative d'un grain n'est jamais ajoutée aux activités", () => {
    const d = t01();
    d.entities.grains.forEach((g) => (g.indicativeDurationMin = 60));
    expect(computeDuration(d).totalMin).toBe(120);
  });
});

describe("G1-01 couverture et avertissements de conception", () => {
  it("objectif sans activité ni évaluation : avertissements C01/C02, couverture 3/4", () => {
    const d = t01();
    d.entities.objectives.push({ id: "o4", label: "Objectif isolé", nodeIds: ["c2"] });
    const r = validateProject(d);
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(["C01_OBJECTIF_SANS_ACTIVITE", "C02_OBJECTIF_SANS_EVALUATION"]));
    expect(computeCoverage(d).activities).toEqual({ numerator: 3, denominator: 4, value: 0.75 });
  });

  it("évaluation sans critère : avertissement C03 et couverture critères < couverture évaluations", () => {
    const d = t01();
    dropCriteriaOf(d, "e1");
    expect(validateProject(d).warnings.map((w) => w.code)).toContain("C03_EVALUATION_SANS_CRITERE");
    const c = computeCoverage(d);
    expect(c.assessments.numerator).toBe(3);
    expect(c.criteria.numerator).toBe(2);
  });

  it("projet vide : couverture N/A (value null), pas de division par zéro", () => {
    const d = t01();
    for (const k of Object.keys(d.entities) as (keyof typeof d.entities)[]) if (k !== "variants") (d.entities[k] as unknown[]) = [];
    d.relations = { nodeRelations: [], assessmentLinks: [], pathEdges: [] };
    expect(validateProject(d).ok).toBe(true);
    expect(computeCoverage(d).activities).toEqual({ numerator: 0, denominator: 0, value: null });
    expect(computeDuration(d)).toMatchObject({ totalMin: 0, complete: true });
  });
});
