import { readFileSync } from "node:fs";
import { fixtureToAtelier, type ProjectData } from "../spikes/data-model/src/index.ts";

export const fixtureRaw = () => JSON.parse(readFileSync(new URL("../fixtures/T01_fixture.json", import.meta.url), "utf8"));
export const t01 = (): ProjectData => structuredClone(fixtureToAtelier(fixtureRaw()));

/** Projet T01 enrichi de n activités supplémentaires (tableaux multi-pages, T15). */
export function bigDeroule(n: number): ProjectData {
  const d = t01();
  for (let i = 0; i < n; i++) {
    d.entities.activities.push({
      id: `x${i}`, sequenceId: i % 2 ? "s1" : "s2", title: `Activité supplémentaire n°${i + 1} avec un intitulé volontairement long pour tester le retour à la ligne`,
      durationMin: 5, objectiveIds: ["o1", "o2"], resourceIds: ["r1", "r2"],
    });
  }
  return d;
}

/** Variante brouillon (T10) : durée inconnue et objectif sans évaluation. */
export function draftProject(): ProjectData {
  const d = t01();
  d.entities.activities[0]!.durationMin = null;
  dropAssessment(d, "e1");
  return d;
}

/** Retire une évaluation avec ses critères et ses liens (sinon références orphelines). */
export function dropAssessment(d: ProjectData, id: string): void {
  d.entities.assessments = d.entities.assessments.filter((e) => e.id !== id);
  d.entities.criteria = d.entities.criteria.filter((k) => k.assessmentId !== id);
  d.relations.assessmentLinks = d.relations.assessmentLinks.filter((l) => l.assessmentId !== id);
}

/** Retire les critères d'une évaluation en gardant l'évaluation et ses liens. */
export function dropCriteriaOf(d: ProjectData, id: string): void {
  d.entities.criteria = d.entities.criteria.filter((k) => k.assessmentId !== id);
  for (const l of d.relations.assessmentLinks) if (l.assessmentId === id) l.criterionIds = [];
}

/** T04 : tronc de 60 min, puis alternative de 20 ou de 40 min (parcours distincts, durées 80 et 100). */
export function t04(): ProjectData {
  const d = t01();
  dropAssessment(d, "e1");
  dropAssessment(d, "e2");
  const act = (id: string, seq: string, min: number) => ({ id, sequenceId: seq, title: `Activité ${id}`, durationMin: min, objectiveIds: ["o1"], resourceIds: [] });
  d.entities.activities = [act("t1", "s1", 60), act("a", "s2", 20), act("b", "s2", 40)];
  d.relations.pathEdges = [
    { id: "p1", variantId: "v1", sourceActivityId: "t1", targetActivityId: "a", condition: "Positionnement réussi" },
    { id: "p2", variantId: "v1", sourceActivityId: "t1", targetActivityId: "b", condition: "Positionnement à renforcer" },
  ];
  return d;
}
