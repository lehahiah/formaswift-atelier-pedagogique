import type { ProjectData } from "./schema.ts";
import { variantActivities } from "./compute.ts";

export type DuplicateResult = { ok: true; data: ProjectData; variantId: string; idMap: Record<string, string> } | { ok: false; reason: string };

/**
 * Duplique une variante (T09, F13). Les objectifs, grains, ressources et nœuds restent COMMUNS (mêmes identifiants) ;
 * modules, séquences, activités, évaluations, critères, liens, parcours, sessions, interventions, accompagnement et plans
 * sont copiés avec de nouveaux identifiants cohérents, donc modifiables indépendamment. Les adaptations (niveau projet)
 * ne sont pas copiées. Le projet source n'est pas modifié.
 */
export function duplicateVariant(d: ProjectData, sourceId: string, newName: string, newId?: string): DuplicateResult {
  const src = d.entities.variants.find((v) => v.id === sourceId);
  if (!src) return { ok: false, reason: `Variante « ${sourceId} » introuvable.` };
  if (!newName.trim()) return { ok: false, reason: "Nom de variante vide." };
  const taken = new Set<string>();
  const e = d.entities;
  for (const col of [e.variants, e.modules, e.sequences, e.activities, e.assessments, e.criteria, e.sessions, e.interventions, e.supportActions, d.relations.pathEdges] as { id: string }[][])
    for (const x of col) taken.add(x.id);
  if (newId !== undefined && taken.has(newId)) return { ok: false, reason: `Identifiant « ${newId} » déjà utilisé.` };
  const vid = newId ?? fresh(taken, "v");
  taken.add(vid);
  const map: Record<string, string> = { [sourceId]: vid };
  const remap = (id: string) => map[id] ?? id;
  const copyId = (id: string) => (map[id] ??= fresh(taken, `${id}-c`));

  const next = structuredClone(d);
  const n = next.entities;
  n.variants.push({ ...structuredClone(src), id: vid, name: newName.trim() });
  const modules = e.modules.filter((m) => m.variantId === sourceId);
  const seqs = e.sequences.filter((s) => s.variantId === sourceId);
  const acts = variantActivities(d, sourceId);
  const asms = e.assessments.filter((a) => a.variantId === sourceId);
  for (const m of modules) n.modules.push({ ...m, id: copyId(m.id), variantId: vid });
  for (const s of seqs) n.sequences.push({ ...structuredClone(s), id: copyId(s.id), variantId: vid, moduleId: s.moduleId ? remap(s.moduleId) : s.moduleId });
  for (const a of acts) n.activities.push({ ...structuredClone(a), id: copyId(a.id), sequenceId: remap(a.sequenceId) });
  for (const a of asms) n.assessments.push({ ...structuredClone(a), id: copyId(a.id), variantId: vid, activityIds: a.activityIds.map(remap) });
  for (const c of e.criteria.filter((c) => asms.some((a) => a.id === c.assessmentId))) n.criteria.push({ ...c, id: copyId(c.id), assessmentId: remap(c.assessmentId) });
  for (const l of d.relations.assessmentLinks.filter((l) => asms.some((a) => a.id === l.assessmentId)))
    next.relations.assessmentLinks.push({ assessmentId: remap(l.assessmentId), objectiveId: l.objectiveId, criterionIds: l.criterionIds.map(remap) });
  for (const p of d.relations.pathEdges.filter((p) => p.variantId === sourceId))
    next.relations.pathEdges.push({ ...p, id: copyId(p.id), variantId: vid, sourceActivityId: remap(p.sourceActivityId), targetActivityId: remap(p.targetActivityId) });
  for (const s of e.sessions.filter((s) => s.variantId === sourceId)) n.sessions.push({ ...structuredClone(s), id: copyId(s.id), variantId: vid, activityIds: s.activityIds.map(remap) });
  for (const i of e.interventions.filter((i) => i.variantId === sourceId))
    n.interventions.push({ ...i, id: copyId(i.id), variantId: vid, activityId: i.activityId ? remap(i.activityId) : i.activityId, sessionId: i.sessionId ? remap(i.sessionId) : i.sessionId });
  for (const s of e.supportActions.filter((s) => s.variantId === sourceId)) n.supportActions.push({ ...structuredClone(s), id: copyId(s.id), variantId: vid, activityIds: s.activityIds.map(remap) });
  for (const p of e.distancePlans.filter((p) => p.variantId === sourceId)) n.distancePlans.push({ ...structuredClone(p), variantId: vid, assessmentIds: p.assessmentIds.map(remap) });
  for (const p of e.afestPlans.filter((p) => p.variantId === sourceId))
    n.afestPlans.push({ ...structuredClone(p), variantId: vid, situationActivityIds: p.situationActivityIds.map(remap), reflectivePhaseActivityIds: p.reflectivePhaseActivityIds.map(remap), assessmentIds: p.assessmentIds.map(remap) });
  return { ok: true, data: next, variantId: vid, idMap: map };
}

let seq = 0;
function fresh(taken: Set<string>, prefix: string): string {
  let id: string;
  do id = `${prefix}${++seq}`; while (taken.has(id));
  taken.add(id);
  return id;
}
