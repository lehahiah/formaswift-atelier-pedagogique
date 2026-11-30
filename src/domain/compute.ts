import type { Activity, ProjectData } from "./schema.ts";

/* ---------- Accès par variante ---------- */

export const defaultVariantId = (d: ProjectData): string => d.entities.variants[0]!.id;
export const variantSequences = (d: ProjectData, v = defaultVariantId(d)) => d.entities.sequences.filter((s) => s.variantId === v);
/** Activités d'une variante, dans l'ordre des séquences puis des tableaux. */
export function variantActivities(d: ProjectData, v = defaultVariantId(d)): Activity[] {
  return variantSequences(d, v).flatMap((s) => d.entities.activities.filter((a) => a.sequenceId === s.id));
}
export const variantAssessments = (d: ProjectData, v = defaultVariantId(d)) => d.entities.assessments.filter((e) => e.variantId === v);
export const assessmentObjectiveIds = (d: ProjectData, assessmentId: string) =>
  d.relations.assessmentLinks.filter((l) => l.assessmentId === assessmentId).map((l) => l.objectiveId);
export const assessmentCriterionIds = (d: ProjectData, assessmentId: string) =>
  d.entities.criteria.filter((c) => c.assessmentId === assessmentId).map((c) => c.id);

/* ---------- Parcours et durées ---------- */

export interface PathResult { activityIds: string[]; durationMin: number; complete: boolean }
export interface PathsInfo { paths: PathResult[]; hasAlternatives: boolean; orphanActivityIds: string[]; truncated: boolean }
const MAX_PATHS = 1000;

/**
 * Chemins d'une variante. Sans arête : un seul chemin, toutes les activités dans l'ordre.
 * Avec arêtes : tous les chemins source vers puits ; les alternatives ne s'additionnent jamais (T04).
 * Les évaluations autonomes datées de la variante comptent sur chaque chemin (elles sont obligatoires).
 */
export function computePaths(d: ProjectData, v = defaultVariantId(d)): PathsInfo {
  const acts = variantActivities(d, v);
  const byId = new Map(acts.map((a) => [a.id, a]));
  const edges = d.relations.pathEdges.filter((e) => e.variantId === v);
  const standalone = variantAssessments(d, v).filter((e) => e.activityIds.length === 0);
  const extraKnown = standalone.reduce((s, e) => s + (e.durationMin ?? 0), 0);
  const extraComplete = standalone.every((e) => e.durationMin !== null && e.durationMin !== undefined);
  const make = (ids: string[]): PathResult => {
    let sum = extraKnown, complete = extraComplete;
    for (const id of ids) {
      const m = byId.get(id)?.durationMin;
      if (m === null || m === undefined) complete = false; else sum += m;
    }
    return { activityIds: ids, durationMin: sum, complete };
  };
  if (edges.length === 0) return { paths: [make(acts.map((a) => a.id))], hasAlternatives: false, orphanActivityIds: [], truncated: false };

  const out = new Map<string, string[]>();
  const hasIn = new Set<string>();
  const nodes = new Set<string>();
  for (const e of edges) {
    (out.get(e.sourceActivityId) ?? out.set(e.sourceActivityId, []).get(e.sourceActivityId)!).push(e.targetActivityId);
    hasIn.add(e.targetActivityId);
    nodes.add(e.sourceActivityId); nodes.add(e.targetActivityId);
  }
  const paths: PathResult[] = [];
  let truncated = false;
  const walk = (id: string, trail: string[]) => {
    if (paths.length >= MAX_PATHS) { truncated = true; return; }
    if (trail.includes(id)) return; // cycle : refusé par la validation, ignoré ici par sécurité
    const next = [...trail, id];
    const kids = out.get(id);
    if (!kids?.length) { paths.push(make(next)); return; }
    for (const k of kids) walk(k, next);
  };
  for (const n of nodes) if (!hasIn.has(n)) walk(n, []);
  return { paths, hasAlternatives: paths.length > 1, orphanActivityIds: acts.map((a) => a.id).filter((id) => !nodes.has(id)), truncated };
}

export interface DurationResult {
  /** Durée du parcours unique, ou commune à tous les parcours ; null s'il existe des alternatives de durées différentes. */
  totalMin: number | null;
  minMin: number;
  maxMin: number;
  /** false si au moins une durée est inconnue : les totaux sont alors partiels (R03). */
  complete: boolean;
  unknownActivityIds: string[];
  paths: PathResult[];
  hasAlternatives: boolean;
  /** Somme brute des activités de la séquence (information, pas une durée de parcours quand il y a des alternatives). */
  bySequence: Record<string, { totalMin: number; complete: boolean }>;
}

/**
 * Durée pédagogique apprenant d'une variante, calculée sur les OCCURRENCES planifiées (R02) et par chemin (R03) :
 * activités et évaluations autonomes datées. Évaluations intégrées et durées indicatives de grains ne comptent jamais.
 */
export function computeDuration(d: ProjectData, v = defaultVariantId(d)): DurationResult {
  const info = computePaths(d, v);
  const unknown: string[] = [];
  const bySequence: DurationResult["bySequence"] = {};
  for (const s of variantSequences(d, v)) bySequence[s.id] = { totalMin: 0, complete: true };
  for (const a of variantActivities(d, v)) {
    const slot = bySequence[a.sequenceId]!;
    if (a.durationMin === null) { unknown.push(a.id); slot.complete = false; } else slot.totalMin += a.durationMin;
  }
  for (const e of variantAssessments(d, v)) if (e.activityIds.length === 0 && (e.durationMin === null || e.durationMin === undefined)) unknown.push(e.id);
  const durations = info.paths.map((p) => p.durationMin);
  const min = Math.min(...durations), max = Math.max(...durations);
  return {
    totalMin: min === max ? min : null,
    minMin: durations.length ? min : 0,
    maxMin: durations.length ? max : 0,
    complete: unknown.length === 0,
    unknownActivityIds: unknown,
    paths: info.paths,
    hasAlternatives: info.hasAlternatives,
    bySequence,
  };
}

/* ---------- Couverture ---------- */

export interface Ratio { numerator: number; denominator: number; value: number | null }
const ratio = (n: number, dn: number): Ratio => ({ numerator: n, denominator: dn, value: dn === 0 ? null : n / dn });

export interface CoverageResult {
  activities: Ratio;
  assessments: Ratio;
  /** Objectifs évalués par au moins une évaluation dont le lien porte au moins un critère. */
  criteria: Ratio;
  byObjective: Record<string, { activityIds: string[]; assessmentIds: string[]; criterionIds: string[] }>;
}

/** Couverture prévue d'une variante (lien existant, jamais acquisition effective) : chaque objectif compte une fois (R05). */
export function computeCoverage(d: ProjectData, v = defaultVariantId(d)): CoverageResult {
  const acts = variantActivities(d, v);
  const asms = variantAssessments(d, v);
  const asmIds = new Set(asms.map((e) => e.id));
  const links = d.relations.assessmentLinks.filter((l) => asmIds.has(l.assessmentId));
  const byObjective: CoverageResult["byObjective"] = {};
  let a = 0, e = 0, k = 0;
  for (const o of d.entities.objectives) {
    const activityIds = acts.filter((x) => x.objectiveIds.includes(o.id)).map((x) => x.id);
    const ol = links.filter((l) => l.objectiveId === o.id);
    const criterionIds = [...new Set(ol.flatMap((l) => l.criterionIds))];
    byObjective[o.id] = { activityIds, assessmentIds: [...new Set(ol.map((l) => l.assessmentId))], criterionIds };
    if (activityIds.length) a++;
    if (ol.length) e++;
    if (criterionIds.length) k++;
  }
  const n = d.entities.objectives.length;
  return { activities: ratio(a, n), assessments: ratio(e, n), criteria: ratio(k, n), byObjective };
}

export interface ResourceUsage { resourceId: string; title: string; activityIds: string[] }

/** Ressources dédupliquées par identifiant (R04, T05) : une ligne de production par ressource, usages de la variante. */
export function computeResources(d: ProjectData, v = defaultVariantId(d)): { distinctUsed: number; defined: number; usages: ResourceUsage[] } {
  const acts = variantActivities(d, v);
  const usages: ResourceUsage[] = d.entities.resources.map((r) => ({
    resourceId: r.id, title: r.title, activityIds: acts.filter((a) => a.resourceIds.includes(r.id)).map((a) => a.id),
  }));
  return { distinctUsed: usages.filter((u) => u.activityIds.length > 0).length, defined: usages.length, usages };
}

/* ---------- Modalités (T02) ---------- */

export interface ModalityBreakdown {
  /** `longest-path` si la variante a des alternatives : on mesure le parcours le plus long, jamais la somme de tous. */
  basis: "all-activities" | "longest-path";
  totalMin: number;
  location: Record<"presentiel" | "distance" | "inconnu", number>;
  synchronization: Record<"synchrone" | "asynchrone" | "inconnu", number>;
  situation: Record<"standard" | "travail" | "afest" | "inconnu", number>;
  /** Partition exclusive : P présentiel, S distance synchrone, A distance asynchrone ; le reste est inconnu ou incohérent. */
  psa: Record<"P" | "S" | "A" | "inconnu", number>;
  unknownDurationActivityIds: string[];
}

/**
 * Répartition en minutes par dimension INDÉPENDANTE (lieu, synchronisation, situation), plus la partition P/S/A.
 * L'AFEST est une situation, pas un lieu : elle n'est jamais comptée dans le lieu. Une valeur absente va dans « inconnu »,
 * jamais dans une catégorie par défaut ; une durée inconnue n'est comptée nulle part (signalée).
 */
export function computeModality(d: ProjectData, v = defaultVariantId(d)): ModalityBreakdown {
  const info = computePaths(d, v);
  const longest = info.hasAlternatives ? [...info.paths].sort((a, b) => b.durationMin - a.durationMin)[0]! : info.paths[0]!;
  const ids = new Set(longest.activityIds);
  const acts = variantActivities(d, v).filter((a) => ids.has(a.id));
  const out: ModalityBreakdown = {
    basis: info.hasAlternatives ? "longest-path" : "all-activities", totalMin: 0,
    location: { presentiel: 0, distance: 0, inconnu: 0 }, synchronization: { synchrone: 0, asynchrone: 0, inconnu: 0 },
    situation: { standard: 0, travail: 0, afest: 0, inconnu: 0 }, psa: { P: 0, S: 0, A: 0, inconnu: 0 }, unknownDurationActivityIds: [],
  };
  for (const a of acts) {
    if (a.durationMin === null) { out.unknownDurationActivityIds.push(a.id); continue; }
    const m = a.durationMin;
    out.totalMin += m;
    out.location[a.location ?? "inconnu"] += m;
    out.synchronization[a.synchronization ?? "inconnu"] += m;
    out.situation[a.situation ?? "inconnu"] += m;
    const psa = a.location === "presentiel" ? "P" : a.location === "distance" && a.synchronization === "synchrone" ? "S" : a.location === "distance" && a.synchronization === "asynchrone" ? "A" : "inconnu";
    out.psa[psa] += m;
  }
  return out;
}

/* ---------- Charge des intervenants (R13) ---------- */

export interface LoadResult {
  totalMin: number;
  totalExcludingPreparationMin: number;
  byCategory: Record<"preparation" | "animation" | "correction" | "suivi", number>;
  byRole: Record<string, number>;
}

/**
 * Charge des intervenants, distincte de la durée apprenant : seules les tâches unitaires (par apprenant) sont multipliées
 * par l'effectif. Animation collective de 60 min plus correction de 5 min par apprenant pour 10 apprenants : 110 min hors préparation.
 */
export function computeLoad(d: ProjectData, v = defaultVariantId(d)): LoadResult {
  const out: LoadResult = { totalMin: 0, totalExcludingPreparationMin: 0, byCategory: { preparation: 0, animation: 0, correction: 0, suivi: 0 }, byRole: {} };
  for (const i of d.entities.interventions.filter((x) => x.variantId === v)) {
    const m = i.unit === "apprenant" ? i.durationMin * i.headcount : i.durationMin;
    out.totalMin += m;
    if (i.category !== "preparation") out.totalExcludingPreparationMin += m;
    out.byCategory[i.category] += m;
    out.byRole[i.role] = (out.byRole[i.role] ?? 0) + m;
  }
  return out;
}
