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
  d.entities.assessments = d.entities.assessments.filter((e) => e.id !== "e1");
  d.entities.criteria = d.entities.criteria.filter((k) => k.assessmentId !== "e1");
  return d;
}
