import type { ProjectData } from "./schema.ts";

export interface DurationResult {
  totalMin: number;
  /** false si au moins une durée est inconnue : le total est alors partiel (R03). */
  complete: boolean;
  unknownActivityIds: string[];
  bySequence: Record<string, { totalMin: number; complete: boolean }>;
}

/**
 * Durée pédagogique apprenant calculée sur les OCCURRENCES planifiées (R02) :
 * somme des activités + évaluations autonomes datées. Les évaluations intégrées
 * (activityId renseigné) et les durées indicatives de grains ne comptent jamais.
 */
export function computeDuration(d: ProjectData): DurationResult {
  const unknown: string[] = [];
  const bySequence: DurationResult["bySequence"] = {};
  let total = 0;
  for (const s of d.entities.sequences) bySequence[s.id] = { totalMin: 0, complete: true };
  for (const a of d.entities.activities) {
    const slot = (bySequence[a.sequenceId] ??= { totalMin: 0, complete: true });
    if (a.durationMin === null) {
      unknown.push(a.id);
      slot.complete = false;
    } else {
      total += a.durationMin;
      slot.totalMin += a.durationMin;
    }
  }
  for (const e of d.entities.assessments) {
    if (e.activityId === null) {
      if (e.durationMin === null || e.durationMin === undefined) unknown.push(e.id);
      else total += e.durationMin;
    }
  }
  return { totalMin: total, complete: unknown.length === 0, unknownActivityIds: unknown, bySequence };
}

export interface Ratio { numerator: number; denominator: number; value: number | null }
const ratio = (n: number, dn: number): Ratio => ({ numerator: n, denominator: dn, value: dn === 0 ? null : n / dn });

export interface CoverageResult {
  /** Objectifs liés à au moins une activité / objectifs actifs. null si aucun objectif (N/A). */
  activities: Ratio;
  assessments: Ratio;
  /** Objectifs évalués par au moins une évaluation disposant d'au moins un critère. */
  criteria: Ratio;
  byObjective: Record<string, { activityIds: string[]; assessmentIds: string[]; criterionIds: string[] }>;
}

/** Couverture prévue (lien existant), jamais acquisition effective. Chaque objectif est compté une fois. */
export function computeCoverage(d: ProjectData): CoverageResult {
  const byObjective: CoverageResult["byObjective"] = {};
  let a = 0, e = 0, k = 0;
  for (const o of d.entities.objectives) {
    const activityIds = d.entities.activities.filter((x) => x.objectiveIds.includes(o.id)).map((x) => x.id);
    const asms = d.entities.assessments.filter((x) => x.objectiveIds.includes(o.id));
    const criterionIds = d.entities.criteria.filter((c) => asms.some((x) => x.id === c.assessmentId)).map((c) => c.id);
    byObjective[o.id] = { activityIds, assessmentIds: asms.map((x) => x.id), criterionIds };
    if (activityIds.length) a++;
    if (asms.length) e++;
    if (criterionIds.length) k++;
  }
  const n = d.entities.objectives.length;
  return { activities: ratio(a, n), assessments: ratio(e, n), criteria: ratio(k, n), byObjective };
}

export interface ResourceUsage { resourceId: string; title: string; activityIds: string[] }

/** Ressources dédupliquées par identifiant (R04, T05) : une ligne de production par ressource. */
export function computeResources(d: ProjectData): { distinctUsed: number; defined: number; usages: ResourceUsage[] } {
  const usages: ResourceUsage[] = d.entities.resources.map((r) => ({
    resourceId: r.id,
    title: r.title,
    activityIds: d.entities.activities.filter((a) => a.resourceIds.includes(r.id)).map((a) => a.id),
  }));
  return { distinctUsed: usages.filter((u) => u.activityIds.length > 0).length, defined: usages.length, usages };
}
