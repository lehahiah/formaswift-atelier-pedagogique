import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildEnvelope, canonicalize, computeCoverage, computeDuration, computeLoad, computeModality, computePaths, duplicateVariant,
  exportJson, fixtureToAtelier, importJson, validateProject, type ProjectData,
} from "../../spikes/data-model/src/index.ts";
import { snapshotFor } from "../../spikes/shared/snapshot-for.ts";
import { dropAssessment, fixtureRaw, t01, t04 } from "../helpers.ts";

const codes = (d: ProjectData) => {
  const r = validateProject(d);
  return [...r.errors, ...r.warnings].map((i) => i.code);
};
const act = (id: string, seq: string, min: number | null, extra: Record<string, unknown> = {}) => ({ id, sequenceId: seq, title: `Activité ${id}`, durationMin: min, objectiveIds: ["o1"], resourceIds: [], ...extra });

describe("G2-01 migration vers atelier-0.2", () => {
  it("un export atelier-0.1 (somme de contrôle comprise) est contrôlé puis migré sans perte", async () => {
    const r = await importJson(readFileSync(new URL("../../fixtures/T01_atelier-0.1.json", import.meta.url), "utf8"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe("atelier-0.1");
    expect(canonicalize(r.data)).toBe(canonicalize(fixtureToAtelier(fixtureRaw())));
    expect(r.data.entities.variants).toEqual([{ id: "v1", name: "Variante principale" }]);
    expect(r.data.relations.assessmentLinks.map((l) => [l.assessmentId, l.objectiveId, l.criterionIds])).toEqual([
      ["e1", "o1", ["e1-k1"]], ["e2", "o2", ["e2-k1", "e2-k2"]], ["e2", "o3", ["e2-k1", "e2-k2"]],
    ]);
    expect(computeDuration(r.data).totalMin).toBe(120);
  });

  it("un export 0.1 altéré est refusé par SA somme de contrôle avant toute migration", async () => {
    const env = JSON.parse(readFileSync(new URL("../../fixtures/T01_atelier-0.1.json", import.meta.url), "utf8"));
    env.project.title = "falsifié";
    const r = await importJson(JSON.stringify(env));
    expect(!r.ok && r.errors[0]!.code).toBe("SOMME_DE_CONTROLE");
  });

  it("aller-retour atelier-0.2 sans migration, y compris les nouvelles entités", async () => {
    const d = t04();
    d.entities.sessions.push({ id: "se1", variantId: "v1", startsAt: null, endsAt: null, capacity: 12, breaksMin: 10, activityIds: ["t1"] });
    d.entities.interventions.push({ id: "i1", variantId: "v1", role: "formateur", category: "animation", durationMin: 60, unit: "groupe", headcount: 10, activityId: "t1", sessionId: "se1" });
    d.entities.scales.push({ id: "sc1", levels: ["non observé", "à renforcer", "atteint"] });
    const r = await importJson(await exportJson(d, "g2", new Date("2026-12-01T09:00:00Z")));
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.migratedFrom).toBeUndefined(); expect(canonicalize(r.data)).toBe(canonicalize(d)); }
    expect((await buildEnvelope(d)).schemaVersion).toBe("atelier-0.2");
  });
});

describe("G2-01 T04 : parcours alternatifs, durées par chemin", () => {
  it("tronc 60 + alternative 20 ou 40 : chemins de 80 et 100 minutes, pas 120", () => {
    const dur = computeDuration(t04());
    expect(dur.paths.map((p) => [p.activityIds, p.durationMin])).toEqual([[["t1", "a"], 80], [["t1", "b"], 100]]);
    expect(dur.totalMin).toBeNull();
    expect([dur.minMin, dur.maxMin]).toEqual([80, 100]);
    expect(dur.hasAlternatives).toBe(true);
    expect(dur.paths.every((p) => p.durationMin !== 120)).toBe(true);
    expect(dur.complete).toBe(true);
  });

  it("convergence : deux alternatives qui se rejoignent donnent deux chemins", () => {
    const d = t04();
    d.entities.activities.push(act("c", "s2", 10) as any);
    d.relations.pathEdges.push({ id: "p3", variantId: "v1", sourceActivityId: "a", targetActivityId: "c" }, { id: "p4", variantId: "v1", sourceActivityId: "b", targetActivityId: "c" });
    expect(computePaths(d).paths.map((p) => [p.activityIds.join(">"), p.durationMin])).toEqual([["t1>a>c", 90], ["t1>b>c", 110]]);
  });

  it("une évaluation autonome datée compte sur chaque chemin, une seule fois par chemin", () => {
    const d = t04();
    d.entities.assessments.push({ id: "ea", variantId: "v1", activityIds: [], durationMin: 15 });
    d.relations.assessmentLinks.push({ assessmentId: "ea", objectiveId: "o1", criterionIds: [] });
    expect(computeDuration(d).paths.map((p) => p.durationMin)).toEqual([95, 115]);
  });

  it("durée inconnue sur une alternative : ce seul chemin est partiel, jamais zéro implicite", () => {
    const d = t04();
    d.entities.activities.find((a) => a.id === "b")!.durationMin = null;
    const dur = computeDuration(d);
    expect(dur.paths.map((p) => p.complete)).toEqual([true, false]);
    expect(dur.complete).toBe(false);
    expect(dur.paths[1]!.durationMin).toBe(60);
  });

  it("sans arête : un seul chemin, comportement identique à G1", () => {
    const dur = computeDuration(t01());
    expect(dur.hasAlternatives).toBe(false);
    expect(dur.totalMin).toBe(120);
  });

  it("alternatives sans condition d'accès : conseil OM08 ; avec condition : aucun", () => {
    expect(codes(t04())).not.toContain("OM08_ALTERNATIVE_SANS_CONDITION");
    const d = t04();
    delete d.relations.pathEdges[1]!.condition;
    expect(codes(d)).toContain("OM08_ALTERNATIVE_SANS_CONDITION");
  });

  it("cycle de parcours, auto-boucle et arête vers une activité d'une autre variante : refusés", () => {
    const d = t04();
    d.relations.pathEdges.push({ id: "p9", variantId: "v1", sourceActivityId: "a", targetActivityId: "t1" });
    expect(codes(d)).toContain("PARCOURS_CYCLE");
    const e = t04();
    e.relations.pathEdges.push({ id: "p9", variantId: "v1", sourceActivityId: "a", targetActivityId: "a" });
    expect(codes(e)).toContain("PARCOURS_AUTO_BOUCLE");
    const f = t04();
    f.entities.variants.push({ id: "v2", name: "Autre" });
    f.relations.pathEdges[0]!.variantId = "v2";
    expect(codes(f)).toContain("LIEN_INTER_VARIANTES");
  });

  it("activité non reliée alors que des parcours existent : signalée", () => {
    const d = t04();
    d.entities.activities.push(act("z", "s2", 5) as any);
    expect(codes(d)).toContain("PARCOURS_ACTIVITE_ISOLEE");
  });

  it("durée cible dépassée (OM01) : comparée au parcours le plus long", () => {
    const d = t04();
    d.project.durationTargetMin = 90;
    expect(codes(d)).toContain("OM01_DUREE_CIBLE_DEPASSEE");
    d.project.durationTargetMin = 100;
    expect(codes(d)).not.toContain("OM01_DUREE_CIBLE_DEPASSEE");
  });

  it("l'instantané d'une variante à alternatives affiche l'intervalle et le tableau des parcours", () => {
    const s = snapshotFor("concepteur", t04());
    expect(s.totals.hasAlternatives).toBe(true);
    expect(s.totals.durationLabel.replace(/ /g, " ")).toBe("1 h 20 à 1 h 40 selon le parcours");
    expect(s.paths).toHaveLength(2);
    expect(s.deroule.every((r) => r.repere === "Selon le parcours")).toBe(true);
  });
});

describe("G2-01 T09 : variantes", () => {
  const withAssess = () => t01();

  it("copie : objectifs communs, activités et évaluations séparées, projet source intact, résultat valide", () => {
    const d = withAssess();
    const before = canonicalize(d);
    const r = duplicateVariant(d, "v1", "Variante courte", "v2");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(canonicalize(d)).toBe(before);
    const n = r.data;
    expect(validateProject(n).ok).toBe(true);
    expect(n.entities.objectives).toEqual(d.entities.objectives);
    expect(n.entities.resources).toEqual(d.entities.resources);
    const v1Acts = n.entities.activities.filter((a) => d.entities.activities.some((x) => x.id === a.id)).map((a) => a.id);
    expect(v1Acts).toEqual(["a1", "a2", "a3", "a4", "a5"]);
    const v2Acts = n.entities.activities.filter((a) => !v1Acts.includes(a.id));
    expect(v2Acts).toHaveLength(5);
    expect(v2Acts.every((a) => n.entities.sequences.find((s) => s.id === a.sequenceId)!.variantId === "v2")).toBe(true);
    expect(new Set([...v1Acts, ...v2Acts.map((a) => a.id)]).size).toBe(10);
    expect(n.entities.assessments.filter((e) => e.variantId === "v2")).toHaveLength(2);
    expect(computeDuration(n, "v1").totalMin).toBe(120);
    expect(computeDuration(n, "v2").totalMin).toBe(120);
  });

  it("modifier la copie ne modifie pas la source (durée, activité supprimée), et inversement", () => {
    const r = duplicateVariant(t01(), "v1", "Courte", "v2");
    if (!r.ok) throw new Error(r.reason);
    const n = r.data;
    const copyA1 = r.idMap["a1"]!;
    n.entities.activities.find((a) => a.id === copyA1)!.durationMin = 5;
    expect(computeDuration(n, "v1").totalMin).toBe(120);
    expect(computeDuration(n, "v2").totalMin).toBe(105);
    n.entities.activities.find((a) => a.id === "a5")!.durationMin = 0;
    expect(computeDuration(n, "v2").totalMin).toBe(105);
  });

  it("objectif sans évaluation dans UNE seule variante : alerte uniquement pour cette variante", () => {
    const r = duplicateVariant(t01(), "v1", "Courte", "v2");
    if (!r.ok) throw new Error(r.reason);
    const n = r.data;
    for (const a of n.entities.assessments.filter((e) => e.variantId === "v2")) {
      n.relations.assessmentLinks = n.relations.assessmentLinks.filter((l) => l.assessmentId !== a.id || l.objectiveId !== "o1");
    }
    const w = validateProject(n).warnings.filter((x) => x.code === "C02_OBJECTIF_SANS_EVALUATION");
    expect(w).toHaveLength(1);
    expect(w[0]!.message).toContain("[variante Courte]");
    expect(computeCoverage(n, "v1").assessments.numerator).toBe(3);
    expect(computeCoverage(n, "v2").assessments.numerator).toBe(2);
  });

  it("un lien entre variantes (évaluation de v2 sur une activité de v1) est refusé", () => {
    const r = duplicateVariant(t01(), "v1", "Courte", "v2");
    if (!r.ok) throw new Error(r.reason);
    const v2asm = r.data.entities.assessments.find((e) => e.variantId === "v2")!;
    v2asm.activityIds = ["a1"];
    expect(codes(r.data)).toContain("LIEN_INTER_VARIANTES");
  });

  it("l'instantané d'une variante ne contient rien d'une autre (aucune contamination)", () => {
    const r = duplicateVariant(t01(), "v1", "Courte", "v2");
    if (!r.ok) throw new Error(r.reason);
    const n = r.data;
    n.entities.sequences.find((s) => s.variantId === "v2")!.title = "Pratiquer (courte)";
    n.entities.activities.find((a) => a.id === r.idMap["a3"])!.title = "Simulation courte";
    const s1 = snapshotFor("concepteur", n);
    const s2 = snapshotFor("concepteur", n, undefined, "v2");
    expect(s1.deroule.map((x) => x.activityTitle)).toContain("Simulation guidée");
    expect(s1.deroule.map((x) => x.activityTitle)).not.toContain("Simulation courte");
    expect(s2.deroule.map((x: any) => x.activityTitle)).toContain("Simulation courte");
    expect(s2.deroule.map((x: any) => x.activityTitle)).not.toContain("Simulation guidée");
    expect(s2.variant.name).toBe("Courte");
    expect(s2.totals.durationMin).toBe(120);
  });

  it("refus : variante inconnue, nom vide, identifiant déjà pris", () => {
    expect(duplicateVariant(t01(), "zz", "x").ok).toBe(false);
    expect(duplicateVariant(t01(), "v1", "  ").ok).toBe(false);
    expect(duplicateVariant(t01(), "v1", "x", "a1").ok).toBe(false);
  });

  it("une copie de copie reste valide et totalement indépendante (trois variantes)", () => {
    const r1 = duplicateVariant(t01(), "v1", "B", "v2");
    if (!r1.ok) throw new Error(r1.reason);
    const r2 = duplicateVariant(r1.data, "v2", "C", "v3");
    if (!r2.ok) throw new Error(r2.reason);
    expect(validateProject(r2.data).ok).toBe(true);
    expect(r2.data.entities.variants.map((v) => v.id)).toEqual(["v1", "v2", "v3"]);
    const ids = r2.data.entities.activities.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("G2-01 T02 : organisation multimodale et charge", () => {
  /** 840 min : 420 présentiel, 180 distance synchrone, 240 distance asynchrone. */
  function hybride(): ProjectData {
    const d = t01();
    dropAssessment(d, "e1");
    dropAssessment(d, "e2");
    const P = { location: "presentiel", synchronization: "synchrone" }, S = { location: "distance", synchronization: "synchrone" }, A = { location: "distance", synchronization: "asynchrone" };
    d.entities.activities = [
      act("p1", "s1", 120, P), act("p2", "s1", 120, P), act("p3", "s1", 90, P), act("p4", "s1", 90, P),
      act("s1a", "s2", 90, S), act("s2a", "s2", 90, S),
      act("a1", "s2", 80, A), act("a2", "s2", 80, A), act("a3", "s2", 80, A),
    ] as any;
    return d;
  }

  it("partition exacte 840 = 420 P + 180 S + 240 A, vues lieu et synchronisation indépendantes", () => {
    const m = computeModality(hybride());
    expect(m.totalMin).toBe(840);
    expect(m.psa).toEqual({ P: 420, S: 180, A: 240, inconnu: 0 });
    expect(m.location).toEqual({ presentiel: 420, distance: 420, inconnu: 0 });
    expect(m.synchronization).toEqual({ synchrone: 600, asynchrone: 240, inconnu: 0 });
    expect(m.basis).toBe("all-activities");
  });

  it("modifier une durée recalcule immédiatement le total et les parts", () => {
    const d = hybride();
    d.entities.activities.find((a) => a.id === "a1")!.durationMin = 20;
    const m = computeModality(d);
    expect(m.totalMin).toBe(780);
    expect(m.psa.A).toBe(180);
  });

  it("valeurs absentes : rangées en « inconnu », jamais dans une catégorie par défaut ; durée inconnue non comptée", () => {
    const d = hybride();
    delete (d.entities.activities.find((a) => a.id === "p1") as any).location;
    d.entities.activities.find((a) => a.id === "a2")!.durationMin = null;
    const m = computeModality(d);
    expect(m.location.inconnu).toBe(120);
    expect(m.psa.inconnu).toBe(120);
    expect(m.psa.P).toBe(300);
    expect(m.unknownDurationActivityIds).toEqual(["a2"]);
    expect(m.totalMin).toBe(760); // 840 moins la seule activité de durée inconnue (80)
  });

  it("l'AFEST est une situation, pas un lieu : elle ne modifie pas la répartition par lieu", () => {
    const d = hybride();
    d.entities.activities.find((a) => a.id === "p1")!.situation = "afest";
    const m = computeModality(d);
    expect(m.location).toEqual({ presentiel: 420, distance: 420, inconnu: 0 });
    expect(m.situation.afest).toBe(120);
    expect(m.situation.inconnu).toBe(720);
  });

  it("avec alternatives, la répartition porte sur le parcours le plus long, jamais sur la somme", () => {
    const d = t04();
    d.entities.activities.forEach((a) => ((a as any).location = "presentiel"));
    const m = computeModality(d);
    expect(m.basis).toBe("longest-path");
    expect(m.totalMin).toBe(100);
  });

  it("charge : groupe de 10, animation collective 60 min + correction 5 min par apprenant = 110 min hors préparation", () => {
    const d = hybride();
    d.entities.interventions.push(
      { id: "i1", variantId: "v1", role: "formateur", category: "animation", durationMin: 60, unit: "groupe", headcount: 10 },
      { id: "i2", variantId: "v1", role: "formateur", category: "correction", durationMin: 5, unit: "apprenant", headcount: 10 },
      { id: "i3", variantId: "v1", role: "formateur", category: "preparation", durationMin: 90, unit: "forfait", headcount: 1 },
    );
    const l = computeLoad(d);
    expect(l.totalExcludingPreparationMin).toBe(110);
    expect(l.totalMin).toBe(200);
    expect(l.byCategory).toEqual({ preparation: 90, animation: 60, correction: 50, suivi: 0 });
  });

  it("coanimation : heures-personnes par rôle, distinctes de la durée apprenant", () => {
    const d = hybride();
    d.entities.interventions.push(
      { id: "i1", variantId: "v1", role: "formateur", category: "animation", durationMin: 60, unit: "groupe", headcount: 10 },
      { id: "i2", variantId: "v1", role: "co-animateur", category: "animation", durationMin: 60, unit: "groupe", headcount: 10 },
    );
    const l = computeLoad(d);
    expect(l.totalMin).toBe(120);
    expect(l.byRole).toEqual({ formateur: 60, "co-animateur": 60 });
    expect(computeDuration(d).totalMin).toBe(840);
  });

  it("distance sans assistance technique et pédagogique : alerte spécifique ; plan complet : aucune", () => {
    const d = hybride();
    expect(codes(d)).toContain("A06_FOAD_SANS_ASSISTANCE");
    d.entities.distancePlans.push({ variantId: "v1", technicalAssistance: true, pedagogicalAssistance: null, activityInfo: true, assessmentIds: [] });
    expect(codes(d)).toContain("A06_FOAD_SANS_ASSISTANCE");
    d.entities.distancePlans[0]!.pedagogicalAssistance = true;
    expect(codes(d)).not.toContain("A06_FOAD_SANS_ASSISTANCE");
    const p = hybride();
    p.entities.activities.forEach((a) => (a.location = "presentiel"));
    expect(codes(p)).not.toContain("A06_FOAD_SANS_ASSISTANCE");
  });

  it("action d'accompagnement sans responsable : demande de précision (A10)", () => {
    const d = hybride();
    d.entities.supportActions.push({ id: "sa1", variantId: "v1", fn: "technique", action: "Assistance à la connexion", activityIds: ["s1a"] });
    expect(codes(d)).toContain("A10_ACCOMPAGNEMENT_SANS_RESPONSABLE");
    d.entities.supportActions[0]!.responsible = "Assistance technique";
    expect(codes(d)).not.toContain("A10_ACCOMPAGNEMENT_SANS_RESPONSABLE");
  });

  it("projet sans date : sessions valides sans horaires (aucune date inventée)", () => {
    const d = hybride();
    d.entities.sessions.push({ id: "se1", variantId: "v1", activityIds: ["p1"] });
    expect(validateProject(d).ok).toBe(true);
  });
});

describe("G2-01 T03 : AFEST", () => {
  function afest(): ProjectData {
    const d = t01();
    d.entities.activities = [act("w1", "s1", 60, { situation: "afest", location: "presentiel", synchronization: "synchrone" }), act("r1", "s1", 30, { situation: "standard", location: "presentiel", synchronization: "synchrone" })] as any;
    dropAssessment(d, "e1");
    dropAssessment(d, "e2");
    d.entities.assessments.push({ id: "ea", variantId: "v1", activityIds: ["w1"] });
    d.relations.assessmentLinks.push({ assessmentId: "ea", objectiveId: "o1", criterionIds: [] });
    return d;
  }

  it("mise en situation sans phase réflexive : alerte spécifique (OM04)", () => {
    expect(codes(afest())).toContain("OM04_AFEST_SANS_PHASE_REFLEXIVE");
  });

  it("plan complet (analyse, formateur désigné, phase réflexive distincte, évaluation) : plus aucune alerte OM04", () => {
    const d = afest();
    d.entities.afestPlans.push({ variantId: "v1", workAnalysis: true, trainerDesignated: true, situationActivityIds: ["w1"], reflectivePhaseActivityIds: ["r1"], assessmentIds: ["ea"] });
    expect(codes(d).filter((c) => c.startsWith("OM04"))).toEqual([]);
  });

  it("la phase réflexive doit être DISTINCTE de la mise en situation", () => {
    const d = afest();
    d.entities.afestPlans.push({ variantId: "v1", workAnalysis: true, trainerDesignated: true, situationActivityIds: ["w1"], reflectivePhaseActivityIds: ["w1"], assessmentIds: ["ea"] });
    expect(codes(d)).toContain("OM04_AFEST_SANS_PHASE_REFLEXIVE");
  });

  it("composantes inconnues (null) : signalées, jamais supposées satisfaites", () => {
    const d = afest();
    d.entities.afestPlans.push({ variantId: "v1", workAnalysis: null, trainerDesignated: false, situationActivityIds: ["w1"], reflectivePhaseActivityIds: ["r1"], assessmentIds: [] });
    expect(codes(d)).toEqual(expect.arrayContaining(["OM04_AFEST_SANS_ANALYSE", "OM04_AFEST_SANS_FORMATEUR", "OM04_AFEST_SANS_EVALUATION"]));
  });

  it("pratique de travail ordinaire : jamais qualifiée AFEST automatiquement", () => {
    const d = afest();
    d.entities.activities[0]!.situation = "travail";
    expect(codes(d).filter((c) => c.startsWith("OM04"))).toEqual([]);
  });
});

describe("G2-01 intégrité des nouvelles entités", () => {
  it("au moins une variante est exigée", () => {
    const d = t01();
    d.entities.variants = [];
    expect(codes(d)).toContain("STRUCTURE_INVALIDE");
  });

  it("critère d'une autre évaluation, lien en double, plan en double, échelle inconnue : refusés", () => {
    const a = t01();
    a.relations.assessmentLinks[0]!.criterionIds = ["e2-k1"];
    expect(codes(a)).toContain("CRITERE_AUTRE_EVALUATION");
    const b = t01();
    b.relations.assessmentLinks.push({ ...b.relations.assessmentLinks[0]! });
    expect(codes(b)).toContain("LIEN_EN_DOUBLE");
    const c = t01();
    c.entities.distancePlans.push({ variantId: "v1", technicalAssistance: true, pedagogicalAssistance: true, activityInfo: true, assessmentIds: [] }, { variantId: "v1", technicalAssistance: false, pedagogicalAssistance: false, activityInfo: false, assessmentIds: [] });
    expect(codes(c)).toContain("PLAN_EN_DOUBLE");
    const d = t01();
    d.entities.criteria[0]!.scaleId = "sc9";
    expect(codes(d)).toContain("REFERENCE_ORPHELINE");
  });

  it("références orphelines des nouvelles entités : module, session, intervention, accompagnement, adaptation", () => {
    const cases: [string, (d: ProjectData) => void][] = [
      ["module", (d) => d.entities.sequences[0]!.moduleId = "m9"],
      ["session", (d) => d.entities.sessions.push({ id: "se1", variantId: "v1", activityIds: ["zz"] })],
      ["intervention", (d) => d.entities.interventions.push({ id: "i1", variantId: "v1", role: "f", category: "suivi", durationMin: 1, unit: "forfait", headcount: 1, sessionId: "se9" })],
      ["accompagnement", (d) => d.entities.supportActions.push({ id: "s1", variantId: "v1", fn: "accueil", action: "x", activityIds: ["zz"] })],
      ["adaptation", (d) => d.entities.adaptations.push({ id: "ad1", obstacle: "x", action: "y", validation: "propose", activityIds: ["zz"], objectiveIds: [], resourceIds: [], assessmentIds: [] })],
      ["variante inconnue", (d) => d.entities.modules.push({ id: "m1", variantId: "v9", title: "M" })],
    ];
    for (const [name, mutate] of cases) {
      const d = t01();
      mutate(d);
      expect(codes(d), name).toContain("REFERENCE_ORPHELINE");
    }
  });

  it("module d'une autre variante : refusé ; module de la même variante : accepté", () => {
    const d = t01();
    d.entities.variants.push({ id: "v2", name: "B" });
    d.entities.modules.push({ id: "m1", variantId: "v2", title: "M" });
    d.entities.sequences[0]!.moduleId = "m1";
    expect(codes(d)).toContain("LIEN_INTER_VARIANTES");
    d.entities.modules[0]!.variantId = "v1";
    expect(validateProject(d).ok).toBe(true);
  });

  it("identifiants uniques aussi dans les nouvelles collections", () => {
    const d = t01();
    d.entities.variants.push({ id: "v1", name: "doublon" });
    expect(codes(d)).toContain("ID_DOUBLON");
  });
});
