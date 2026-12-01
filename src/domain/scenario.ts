import type { ProjectData } from "./schema.ts";
import { ACTIVITY_FORMATS, LOCATIONS, SYNCHRONIZATIONS } from "./constants.ts";
import { defaultVariantId } from "./compute.ts";
import { newId } from "./project.ts";
import type { OpResult } from "./objectives.ts";

/**
 * Déroulé de la formation (G2-22 suite) : séquences, activités, évaluations et critères, pour la variante principale.
 * Opérations pures qui renvoient un nouveau projet. Aucune donnée n'est inventée : une durée, un format ou un lieu absents restent « à préciser ».
 * Supprimer une activité ne supprime jamais une évaluation : elle devient autonome.
 */
type IdResult = OpResult & { id?: string };
type Format = (typeof ACTIVITY_FORMATS)[number];
type Location = (typeof LOCATIONS)[number];
type Sync = (typeof SYNCHRONIZATIONS)[number];
const clone = (d: ProjectData): ProjectData => structuredClone(d);

export const ACTIVITY_FORMAT_LABELS: Record<Format, string> = { apport: "Apport théorique", groupe: "Travail en groupe", individuel: "Travail individuel", situation: "Mise en situation" };
export const ACTIVITY_FORMAT_PLURALS: Record<Format, string> = { apport: "apports théoriques", groupe: "travaux en groupe", individuel: "travaux individuels", situation: "mises en situation" };

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

/** Séquences de la variante principale, avec leurs activités dans l'ordre. */
export function orderedScenario(d: ProjectData) {
  const v = defaultVariantId(d);
  return d.entities.sequences.filter((s) => s.variantId === v).map((s) => ({ sequence: s, activities: d.entities.activities.filter((a) => a.sequenceId === s.id) }));
}

/* ---------- Séquences ---------- */
export function addSequence(d: ProjectData, title = "Nouvelle séquence", id?: string): IdResult {
  const t = title.trim();
  if (!t) return fail("Intitulé vide.");
  const sid = id ?? newId("s");
  if (d.entities.sequences.some((s) => s.id === sid)) return fail(`Identifiant « ${sid} » déjà utilisé.`);
  const next = clone(d);
  next.entities.sequences.push({ id: sid, variantId: defaultVariantId(d), title: t, grainIds: [] });
  return { ok: true, data: next, id: sid };
}

export function renameSequence(d: ProjectData, id: string, title: string): OpResult {
  const t = title.trim();
  if (!t) return fail("Intitulé vide.");
  const next = clone(d);
  const s = next.entities.sequences.find((x) => x.id === id);
  if (!s) return fail(`Séquence « ${id} » introuvable.`);
  s.title = t;
  return { ok: true, data: next };
}

/** Une séquence qui contient des activités ne se supprime pas : on les déplace ou on les supprime d'abord (rien ne disparaît en cascade). */
export function deleteSequence(d: ProjectData, id: string): OpResult {
  if (!d.entities.sequences.some((s) => s.id === id)) return fail(`Séquence « ${id} » introuvable.`);
  const n = d.entities.activities.filter((a) => a.sequenceId === id).length;
  if (n > 0) return fail(`Cette séquence contient ${n} activité(s) : déplacez-les ou supprimez-les d'abord.`);
  const next = clone(d);
  next.entities.sequences = next.entities.sequences.filter((s) => s.id !== id);
  return { ok: true, data: next };
}

/* ---------- Activités ---------- */
export function addActivity(d: ProjectData, sequenceId: string, title = "Nouvelle activité", id?: string): IdResult {
  const t = title.trim();
  if (!t) return fail("Intitulé vide.");
  if (!d.entities.sequences.some((s) => s.id === sequenceId)) return fail(`Séquence « ${sequenceId} » introuvable.`);
  const aid = id ?? newId("a");
  if (d.entities.activities.some((a) => a.id === aid)) return fail(`Identifiant « ${aid} » déjà utilisé.`);
  const next = clone(d);
  next.entities.activities.push({ id: aid, sequenceId, title: t, durationMin: null, objectiveIds: [], resourceIds: [] });
  return { ok: true, data: next, id: aid };
}

export interface ActivityPatch { title?: string; durationMin?: number | null; format?: Format | null; location?: Location | null; synchronization?: Sync | null }

export function updateActivity(d: ProjectData, id: string, patch: ActivityPatch): OpResult {
  const next = clone(d);
  const a = next.entities.activities.find((x) => x.id === id);
  if (!a) return fail(`Activité « ${id} » introuvable.`);
  if (patch.title !== undefined) { if (!patch.title.trim()) return fail("Intitulé vide."); a.title = patch.title.trim(); }
  if (patch.durationMin !== undefined) {
    if (patch.durationMin !== null && (!Number.isInteger(patch.durationMin) || patch.durationMin < 0)) return fail("La durée doit être un nombre entier de minutes, 0 ou plus.");
    a.durationMin = patch.durationMin;
  }
  if (patch.format !== undefined) a.format = patch.format;
  if (patch.location !== undefined) { a.location = patch.location; if (patch.location !== "distance") a.synchronization = null; }
  if (patch.synchronization !== undefined) { if (patch.synchronization !== null && a.location !== "distance") return fail("La synchronisation ne s'applique qu'à une activité à distance."); a.synchronization = patch.synchronization; }
  return { ok: true, data: next };
}

export function setActivityObjective(d: ProjectData, id: string, objectiveId: string, linked: boolean): OpResult {
  if (!d.entities.objectives.some((o) => o.id === objectiveId)) return fail(`Objectif « ${objectiveId} » introuvable.`);
  const next = clone(d);
  const a = next.entities.activities.find((x) => x.id === id);
  if (!a) return fail(`Activité « ${id} » introuvable.`);
  a.objectiveIds = linked ? [...new Set([...a.objectiveIds, objectiveId])] : a.objectiveIds.filter((o) => o !== objectiveId);
  return { ok: true, data: next };
}

/**
 * Monte ou descend une activité dans l'ordre général du déroulé. Au bord d'une séquence, elle passe dans la séquence voisine
 * (fin de la précédente en montant, début de la suivante en descendant). Identifiants et liens conservés.
 */
export function moveActivity(d: ProjectData, id: string, dir: -1 | 1): OpResult {
  const sc = orderedScenario(d);
  const si = sc.findIndex((x) => x.activities.some((a) => a.id === id));
  if (si === -1) return fail(`Activité « ${id} » introuvable.`);
  const lists = sc.map((x) => x.activities.map((a) => a.id));
  const ai = lists[si]!.indexOf(id);
  const here = lists[si]!;
  if (dir === -1) {
    if (ai > 0) [here[ai - 1], here[ai]] = [here[ai]!, here[ai - 1]!];
    else if (si > 0) { here.splice(ai, 1); lists[si - 1]!.push(id); }
    else return fail("Cette activité est déjà la première.");
  } else {
    if (ai < here.length - 1) [here[ai + 1], here[ai]] = [here[ai]!, here[ai + 1]!];
    else if (si < lists.length - 1) { here.splice(ai, 1); lists[si + 1]!.unshift(id); }
    else return fail("Cette activité est déjà la dernière.");
  }
  const next = clone(d);
  const byId = new Map(next.entities.activities.map((a) => [a.id, a]));
  const ordered: typeof next.entities.activities = [];
  lists.forEach((ids, i) => ids.forEach((aid) => { const a = byId.get(aid)!; a.sequenceId = sc[i]!.sequence.id; ordered.push(a); }));
  const inScenario = new Set(ordered.map((a) => a.id));
  next.entities.activities = [...ordered, ...next.entities.activities.filter((a) => !inScenario.has(a.id))];
  return { ok: true, data: next };
}

/** Supprime une activité et nettoie toutes ses références ; les évaluations qui la suivaient deviennent autonomes (jamais supprimées). */
export function deleteActivity(d: ProjectData, id: string): OpResult & { detachedAssessmentIds?: string[] } {
  if (!d.entities.activities.some((a) => a.id === id)) return fail(`Activité « ${id} » introuvable.`);
  const next = clone(d);
  next.entities.activities = next.entities.activities.filter((a) => a.id !== id);
  const detached = next.entities.assessments.filter((a) => a.activityIds.includes(id)).map((a) => a.id);
  for (const a of next.entities.assessments) a.activityIds = a.activityIds.filter((x) => x !== id);
  next.relations.pathEdges = next.relations.pathEdges.filter((e) => e.sourceActivityId !== id && e.targetActivityId !== id);
  for (const s of next.entities.sessions) s.activityIds = s.activityIds.filter((x) => x !== id);
  for (const i of next.entities.interventions) if (i.activityId === id) i.activityId = null;
  for (const x of next.entities.supportActions) x.activityIds = x.activityIds.filter((a) => a !== id);
  for (const x of next.entities.adaptations) x.activityIds = x.activityIds.filter((a) => a !== id);
  for (const p of next.entities.afestPlans) { p.situationActivityIds = p.situationActivityIds.filter((a) => a !== id); p.reflectivePhaseActivityIds = p.reflectivePhaseActivityIds.filter((a) => a !== id); }
  return { ok: true, data: next, detachedAssessmentIds: detached };
}

/* ---------- Évaluations et critères ---------- */
export function addAssessment(d: ProjectData, activityId: string | null = null, id?: string): IdResult {
  if (activityId && !d.entities.activities.some((a) => a.id === activityId)) return fail(`Activité « ${activityId} » introuvable.`);
  const aid = id ?? newId("e");
  if (d.entities.assessments.some((a) => a.id === aid)) return fail(`Identifiant « ${aid} » déjà utilisé.`);
  const next = clone(d);
  next.entities.assessments.push({ id: aid, variantId: defaultVariantId(d), activityIds: activityId ? [activityId] : [] });
  return { ok: true, data: next, id: aid };
}

/** Une évaluation suit une activité ou reste autonome (null). */
export function setAssessmentActivity(d: ProjectData, id: string, activityId: string | null): OpResult {
  if (activityId && !d.entities.activities.some((a) => a.id === activityId)) return fail(`Activité « ${activityId} » introuvable.`);
  const next = clone(d);
  const a = next.entities.assessments.find((x) => x.id === id);
  if (!a) return fail(`Évaluation « ${id} » introuvable.`);
  a.activityIds = activityId ? [activityId] : [];
  return { ok: true, data: next };
}

/** Relie ou détache un objectif jugé. Un nouvel objectif jugé reçoit tous les critères existants de l'évaluation (finesse par critère : lot ultérieur). */
export function setAssessmentObjective(d: ProjectData, id: string, objectiveId: string, linked: boolean): OpResult {
  if (!d.entities.objectives.some((o) => o.id === objectiveId)) return fail(`Objectif « ${objectiveId} » introuvable.`);
  if (!d.entities.assessments.some((a) => a.id === id)) return fail(`Évaluation « ${id} » introuvable.`);
  const next = clone(d);
  const has = next.relations.assessmentLinks.some((l) => l.assessmentId === id && l.objectiveId === objectiveId);
  if (linked && !has) next.relations.assessmentLinks.push({ assessmentId: id, objectiveId, criterionIds: next.entities.criteria.filter((c) => c.assessmentId === id).map((c) => c.id) });
  if (!linked) next.relations.assessmentLinks = next.relations.assessmentLinks.filter((l) => !(l.assessmentId === id && l.objectiveId === objectiveId));
  return { ok: true, data: next };
}

/** Ajoute un critère de réussite ; il juge les objectifs déjà reliés à l'évaluation. */
export function addCriterion(d: ProjectData, assessmentId: string, label: string, id?: string): IdResult {
  const t = label.trim();
  if (!t) return fail("Intitulé vide.");
  if (!d.entities.assessments.some((a) => a.id === assessmentId)) return fail(`Évaluation « ${assessmentId} » introuvable.`);
  const cid = id ?? newId("c");
  if (d.entities.criteria.some((c) => c.id === cid)) return fail(`Identifiant « ${cid} » déjà utilisé.`);
  const next = clone(d);
  next.entities.criteria.push({ id: cid, assessmentId, label: t });
  for (const l of next.relations.assessmentLinks) if (l.assessmentId === assessmentId) l.criterionIds.push(cid);
  return { ok: true, data: next, id: cid };
}

export function renameCriterion(d: ProjectData, id: string, label: string): OpResult {
  const t = label.trim();
  if (!t) return fail("Intitulé vide.");
  const next = clone(d);
  const c = next.entities.criteria.find((x) => x.id === id);
  if (!c) return fail(`Critère « ${id} » introuvable.`);
  c.label = t;
  return { ok: true, data: next };
}

export function removeCriterion(d: ProjectData, id: string): OpResult {
  if (!d.entities.criteria.some((c) => c.id === id)) return fail(`Critère « ${id} » introuvable.`);
  const next = clone(d);
  next.entities.criteria = next.entities.criteria.filter((c) => c.id !== id);
  for (const l of next.relations.assessmentLinks) l.criterionIds = l.criterionIds.filter((c) => c !== id);
  return { ok: true, data: next };
}

/** Supprime une évaluation avec ses critères et ses liens aux objectifs (les objectifs eux-mêmes ne sont jamais touchés). */
export function deleteAssessment(d: ProjectData, id: string): OpResult {
  if (!d.entities.assessments.some((a) => a.id === id)) return fail(`Évaluation « ${id} » introuvable.`);
  const next = clone(d);
  next.entities.assessments = next.entities.assessments.filter((a) => a.id !== id);
  next.entities.criteria = next.entities.criteria.filter((c) => c.assessmentId !== id);
  next.relations.assessmentLinks = next.relations.assessmentLinks.filter((l) => l.assessmentId !== id);
  for (const p of next.entities.distancePlans) p.assessmentIds = p.assessmentIds.filter((a) => a !== id);
  for (const p of next.entities.afestPlans) p.assessmentIds = p.assessmentIds.filter((a) => a !== id);
  for (const x of next.entities.adaptations) x.assessmentIds = x.assessmentIds.filter((a) => a !== id);
  return { ok: true, data: next };
}
