/**
 * Versions adaptées d'une formation (G2-31). La première variante est la référence, jamais modifiée par une adaptation ;
 * chaque version adaptée en est une copie (déroulé, évaluations, critères), créée pour un groupe à partir de l'analyse de ses besoins.
 * L'atelier montre une « vue » du projet réduite à la version choisie : le déroulé, les contrôles et les documents y travaillent
 * sans savoir qu'il existe d'autres versions ; les modifications sont ensuite reportées dans cette version seulement.
 * Les écarts avec la référence sont calculés (jamais saisis) ; le concepteur écrit pourquoi. Domaine pur.
 */
import type { ProjectData } from "./schema.ts";
import { duplicateVariant } from "./variants.ts";
import { variantActivities } from "./compute.ts";
import { objectiveLevel } from "./objectiveDetails.ts";
import { BLOOM_LEVELS } from "./bloom.ts";
import type { OpResult } from "./objectives.ts";

export const referenceId = (d: ProjectData): string => d.entities.variants[0]!.id;
export const isReference = (d: ProjectData, vid: string) => referenceId(d) === vid;
const clone = <T>(x: T): T => structuredClone(x);

/** Crée une version adaptée à partir de la référence. */
export function createVersion(d: ProjectData, name: string, needs: string): OpResult & { versionId?: string } {
  const ref = referenceId(d);
  const r = duplicateVariant(d, ref, name);
  if (!r.ok) return r;
  const origin: Record<string, string> = {};
  const keep = new Set([...d.entities.sequences, ...d.entities.activities, ...d.entities.assessments, ...d.entities.criteria].map((x) => x.id));
  for (const [src, copy] of Object.entries(r.idMap)) if (keep.has(src) && src !== copy) origin[copy] = src;
  const next = r.data;
  const v = next.entities.variants.find((x) => x.id === r.variantId)!;
  v.origin = origin;
  if (needs.trim()) v.needs = needs.trim();
  delete v.justifications; delete v.objectiveLevels;
  return { ok: true, data: next, versionId: r.variantId };
}

/** Vue du projet réduite à une version : une seule variante, ses seules séquences, activités, évaluations ; niveaux d'objectifs propres à la version appliqués. */
export function projectVersion(d: ProjectData, vid: string): ProjectData {
  const v = d.entities.variants.find((x) => x.id === vid) ?? d.entities.variants[0]!;
  const id = v.id;
  const n = clone(d);
  const e = n.entities;
  const seqIds = new Set(e.sequences.filter((s) => s.variantId === id).map((s) => s.id));
  const asmIds = new Set(e.assessments.filter((a) => a.variantId === id).map((a) => a.id));
  e.variants = [clone(v)];
  e.modules = e.modules.filter((x) => x.variantId === id);
  e.sequences = e.sequences.filter((x) => x.variantId === id);
  e.activities = e.activities.filter((a) => seqIds.has(a.sequenceId));
  e.assessments = e.assessments.filter((a) => a.variantId === id);
  e.criteria = e.criteria.filter((c) => asmIds.has(c.assessmentId));
  e.sessions = e.sessions.filter((x) => x.variantId === id);
  e.interventions = e.interventions.filter((x) => x.variantId === id);
  e.supportActions = e.supportActions.filter((x) => x.variantId === id);
  e.distancePlans = e.distancePlans.filter((x) => x.variantId === id);
  e.afestPlans = e.afestPlans.filter((x) => x.variantId === id);
  n.relations.pathEdges = n.relations.pathEdges.filter((x) => x.variantId === id);
  n.relations.assessmentLinks = n.relations.assessmentLinks.filter((l) => asmIds.has(l.assessmentId));
  for (const o of e.objectives) { const lv = v.objectiveLevels?.[o.id]; if (lv) o.bloomLevel = lv; }
  return n;
}

/** Reporte dans le projet complet ce qui a été modifié dans la vue d'une version (déroulé, évaluations, et la fiche de la version). Le reste du projet n'est pas touché. */
export function mergeVersion(full: ProjectData, vid: string, view: ProjectData): ProjectData {
  const n = clone(full);
  const e = n.entities, w = view.entities;
  const oldSeq = new Set(full.entities.sequences.filter((s) => s.variantId === vid).map((s) => s.id));
  const oldAsm = new Set(full.entities.assessments.filter((a) => a.variantId === vid).map((a) => a.id));
  /** Remplace les éléments de la version à l'endroit où ils étaient (l'ordre du reste du projet ne bouge pas). */
  const slot = <T>(mine: T[], theirs: T[], isOld: (x: T) => boolean): T[] => {
    const at = mine.findIndex(isOld);
    const rest = mine.filter((x) => !isOld(x));
    const pos = at < 0 ? rest.length : mine.slice(0, at).filter((x) => !isOld(x)).length;
    return [...rest.slice(0, pos), ...theirs, ...rest.slice(pos)];
  };
  const byVariant = <T extends { variantId: string }>(mine: T[], theirs: T[]) => slot(mine, theirs.filter((x) => x.variantId === vid), (x) => x.variantId === vid);
  e.modules = byVariant(e.modules, w.modules);
  e.sequences = byVariant(e.sequences, w.sequences);
  e.assessments = byVariant(e.assessments, w.assessments);
  e.sessions = byVariant(e.sessions, w.sessions);
  e.interventions = byVariant(e.interventions, w.interventions);
  e.supportActions = byVariant(e.supportActions, w.supportActions);
  e.distancePlans = byVariant(e.distancePlans, w.distancePlans);
  e.afestPlans = byVariant(e.afestPlans, w.afestPlans);
  n.relations.pathEdges = byVariant(n.relations.pathEdges, view.relations.pathEdges);
  e.activities = slot(e.activities, w.activities, (a) => oldSeq.has(a.sequenceId));
  e.criteria = slot(e.criteria, w.criteria, (c) => oldAsm.has(c.assessmentId));
  n.relations.assessmentLinks = slot(n.relations.assessmentLinks, view.relations.assessmentLinks, (l) => oldAsm.has(l.assessmentId));
  const vv = w.variants.find((x) => x.id === vid);
  if (vv) e.variants = e.variants.map((x) => (x.id === vid ? clone(vv) : x));
  return n;
}

export type DiffKind = "ordre" | "durée" | "ajout" | "retrait" | "format" | "lieu" | "intitulé" | "objectifs" | "évaluation" | "niveau";
export interface VersionDiff { key: string; kind: DiffKind; text: string; why?: string }

const FMT: Record<string, string> = { apport: "apport théorique", groupe: "travail en groupe", individuel: "travail individuel", situation: "mise en situation" };
const LOC: Record<string, string> = { presentiel: "présentiel", distance: "à distance" };

/** Écarts entre une version et la référence, chacun avec une clé stable (pour sa justification). Vide pour la référence. */
export function versionDiff(d: ProjectData, vid: string): VersionDiff[] {
  const ref = referenceId(d);
  if (vid === ref) return [];
  const v = d.entities.variants.find((x) => x.id === vid);
  if (!v) return [];
  const origin = v.origin ?? {};
  const src = (id: string) => origin[id];
  const objLabel = new Map(d.entities.objectives.map((o) => [o.id, o.label]));
  const out: VersionDiff[] = [];
  const push = (key: string, kind: DiffKind, text: string) => out.push({ key, kind, text, ...(v.justifications?.[key] ? { why: v.justifications[key] } : {}) });

  const rSeq = d.entities.sequences.filter((s) => s.variantId === ref);
  const vSeq = d.entities.sequences.filter((s) => s.variantId === vid);
  const commonR = rSeq.map((s) => s.id).filter((id) => vSeq.some((x) => src(x.id) === id));
  const commonV = vSeq.map((s) => src(s.id)).filter((id): id is string => !!id && commonR.includes(id));
  if (commonR.join("|") !== commonV.join("|")) push("seqorder", "ordre", `Ordre des séquences : ${vSeq.map((s) => s.title).join(", puis ")}`);
  for (const s of vSeq) if (!src(s.id)) push(`seqadd:${s.id}`, "ajout", `Séquence ajoutée : « ${s.title} »`);
  for (const s of rSeq) if (!vSeq.some((x) => src(x.id) === s.id)) push(`seqdel:${s.id}`, "retrait", `Séquence retirée : « ${s.title} »`);

  const rActs = variantActivities(d, ref), vActs = variantActivities(d, vid);
  const seqTitle = new Map(d.entities.sequences.map((s) => [s.id, s.title]));
  const commonRA = new Set(rActs.filter((a) => vActs.some((x) => src(x.id) === a.id)).map((a) => a.id));
  /* Activités restées dans la même séquence mais dont l'ordre relatif a changé : celles hors de la plus longue sous-suite commune
     (échanger deux activités n'en signale qu'une, comme on le dirait à voix haute). */
  const reordered = new Set<string>();
  for (const s of rSeq) {
    const stay = (id: string) => vActs.some((x) => src(x.id) === id && src(x.sequenceId) === s.id);
    const r = rActs.filter((a) => a.sequenceId === s.id && stay(a.id)).map((a) => a.id);
    const v = vActs.filter((a) => src(a.sequenceId) === s.id && src(a.id) && r.includes(src(a.id)!)).map((a) => src(a.id)!);
    const L = r.map(() => v.map(() => 0));
    const at = (i: number, j: number) => (i < 0 || j < 0 ? 0 : L[i]![j]!);
    r.forEach((x, i) => v.forEach((y, j) => { L[i]![j] = x === y ? at(i - 1, j - 1) + 1 : Math.max(at(i - 1, j), at(i, j - 1)); }));
    const inLcs = new Set<string>();
    for (let i = r.length - 1, j = v.length - 1; i >= 0 && j >= 0;) { if (r[i] === v[j]) { inLcs.add(r[i]!); i--; j--; } else if (at(i - 1, j) >= at(i, j - 1)) i--; else j--; }
    for (const id of r) if (!inLcs.has(id)) reordered.add(id);
  }
  for (const a of vActs) {
    const o = src(a.id);
    const r = o ? rActs.find((x) => x.id === o) : undefined;
    if (!r) { push(`add:${a.id}`, "ajout", `Activité ajoutée : « ${a.title} »${a.durationMin !== null ? ` (${a.durationMin} min)` : ""}, séquence « ${seqTitle.get(a.sequenceId) ?? ""} »`); continue; }
    if (r.title !== a.title) push(`title:${r.id}`, "intitulé", `« ${r.title} » renommée « ${a.title} »`);
    if (r.durationMin !== a.durationMin) {
      const delta = a.durationMin !== null && r.durationMin !== null ? ` (${a.durationMin > r.durationMin ? "+" : ""}${a.durationMin - r.durationMin} min)` : "";
      push(`dur:${r.id}`, "durée", `« ${a.title} » : ${r.durationMin ?? "?"} min → ${a.durationMin ?? "?"} min${delta}`);
    }
    if ((r.format ?? null) !== (a.format ?? null)) push(`fmt:${r.id}`, "format", `« ${a.title} » : ${r.format ? FMT[r.format] : "format à préciser"} → ${a.format ? FMT[a.format] : "format à préciser"}`);
    if ((r.location ?? null) !== (a.location ?? null) || (r.synchronization ?? null) !== (a.synchronization ?? null)) push(`loc:${r.id}`, "lieu", `« ${a.title} » : ${r.location ? LOC[r.location] : "lieu à préciser"} → ${a.location ? LOC[a.location] : "lieu à préciser"}${a.synchronization ? ` (${a.synchronization})` : ""}`);
    const rSeqOfA = r.sequenceId, vSeqSrc = src(a.sequenceId);
    if (vSeqSrc !== rSeqOfA) push(`move:${r.id}`, "ordre", `« ${a.title} » déplacée vers la séquence « ${seqTitle.get(a.sequenceId) ?? ""} »`);
    else if (reordered.has(r.id)) push(`move:${r.id}`, "ordre", `« ${a.title} » déplacée dans la séquence « ${seqTitle.get(a.sequenceId) ?? ""} »`);
    const ro = [...r.objectiveIds].sort().join("|"), vo = [...a.objectiveIds].sort().join("|");
    if (ro !== vo) {
      const added = a.objectiveIds.filter((x) => !r.objectiveIds.includes(x)).map((x) => objLabel.get(x)), removed = r.objectiveIds.filter((x) => !a.objectiveIds.includes(x)).map((x) => objLabel.get(x));
      push(`obj:${r.id}`, "objectifs", `« ${a.title} » : ${[added.length ? `travaille aussi « ${added.join(" », « ")} »` : "", removed.length ? `ne travaille plus « ${removed.join(" », « ")} »` : ""].filter(Boolean).join(" ; ")}`);
    }
  }
  for (const r of rActs) if (!commonRA.has(r.id)) push(`del:${r.id}`, "retrait", `Activité retirée : « ${r.title} »${r.durationMin !== null ? ` (${r.durationMin} min)` : ""}`);

  const rAsm = d.entities.assessments.filter((a) => a.variantId === ref), vAsm = d.entities.assessments.filter((a) => a.variantId === vid);
  const crit = (aid: string) => d.entities.criteria.filter((c) => c.assessmentId === aid);
  const asmName = (a: { activityIds: string[] }) => { const t = a.activityIds.map((id) => d.entities.activities.find((x) => x.id === id)?.title).filter(Boolean); return t.length ? `l'évaluation de « ${t.join(", ")} »` : "une évaluation autonome"; };
  for (const a of vAsm) {
    const o = src(a.id);
    if (!o || !rAsm.some((x) => x.id === o)) { push(`asmadd:${a.id}`, "évaluation", `Évaluation ajoutée : ${asmName(a)}`); continue; }
    const rc = crit(o).map((c) => c.label), vc = crit(a.id).map((c) => c.label);
    const plus = vc.filter((x) => !rc.includes(x)), minus = rc.filter((x) => !vc.includes(x));
    if (plus.length || minus.length) push(`crit:${o}`, "évaluation", `Critères de ${asmName(a)} : ${[plus.length ? `ajout de « ${plus.join(" », « ")} »` : "", minus.length ? `retrait de « ${minus.join(" », « ")} »` : ""].filter(Boolean).join(" ; ")}`);
  }
  for (const a of rAsm) if (!vAsm.some((x) => src(x.id) === a.id)) push(`asmdel:${a.id}`, "évaluation", `Évaluation retirée : ${asmName(a)}`);

  for (const o of d.entities.objectives) {
    const lv = v.objectiveLevels?.[o.id];
    if (!lv) continue;
    const base = objectiveLevel(o);
    if (base?.level !== lv) push(`lvl:${o.id}`, "niveau", `« ${o.label} » : niveau visé ${base ? `${base.level} · ${base.name}` : "non défini"} → ${lv} · ${BLOOM_LEVELS[lv - 1]!.name}`);
  }
  return out;
}

/** Durée totale de la version et de la référence (minutes connues). */
export function versionDurations(d: ProjectData, vid: string): { version: number; reference: number } {
  const sum = (v: string) => variantActivities(d, v).reduce((s, a) => s + (a.durationMin ?? 0), 0);
  return { version: sum(vid), reference: sum(referenceId(d)) };
}

const patchVersion = (d: ProjectData, vid: string, f: (v: ProjectData["entities"]["variants"][number]) => void): OpResult => {
  if (isReference(d, vid)) return { ok: false, reason: "La référence ne s'adapte pas : créez une version pour un groupe." };
  const i = d.entities.variants.findIndex((x) => x.id === vid);
  if (i < 0) return { ok: false, reason: `Version « ${vid} » introuvable.` };
  const n = clone(d); f(n.entities.variants[i]!); return { ok: true, data: n };
};
export const setVersionNeeds = (d: ProjectData, vid: string, needs: string): OpResult => patchVersion(d, vid, (v) => { if (needs.trim()) v.needs = needs.trim(); else delete v.needs; });
export const renameVersion = (d: ProjectData, vid: string, name: string): OpResult => (name.trim() ? patchVersion(d, vid, (v) => { v.name = name.trim(); }) : { ok: false, reason: "Nom de version vide." });
export function setVersionJustification(d: ProjectData, vid: string, key: string, text: string): OpResult {
  return patchVersion(d, vid, (v) => { const j = { ...(v.justifications ?? {}) }; if (text.trim()) j[key] = text.trim(); else delete j[key]; if (Object.keys(j).length) v.justifications = j; else delete v.justifications; });
}
export function setVersionObjectiveLevel(d: ProjectData, vid: string, objectiveId: string, level: number | null): OpResult {
  if (level !== null && !(Number.isInteger(level) && level >= 1 && level <= 6)) return { ok: false, reason: "Le niveau de Bloom va de 1 à 6." };
  if (!d.entities.objectives.some((o) => o.id === objectiveId)) return { ok: false, reason: `Objectif « ${objectiveId} » introuvable.` };
  return patchVersion(d, vid, (v) => { const m = { ...(v.objectiveLevels ?? {}) }; if (level === null) delete m[objectiveId]; else m[objectiveId] = level; if (Object.keys(m).length) v.objectiveLevels = m; else delete v.objectiveLevels; });
}
/** Supprime une version adaptée et tout son déroulé ; la référence ne peut pas être supprimée. */
export function deleteVersion(d: ProjectData, vid: string): OpResult {
  if (isReference(d, vid)) return { ok: false, reason: "La référence ne peut pas être supprimée." };
  if (!d.entities.variants.some((x) => x.id === vid)) return { ok: false, reason: `Version « ${vid} » introuvable.` };
  const empty = projectVersion(d, vid);
  const w = empty.entities;
  w.modules = []; w.sequences = []; w.activities = []; w.assessments = []; w.criteria = []; w.sessions = []; w.interventions = []; w.supportActions = []; w.distancePlans = []; w.afestPlans = [];
  empty.relations.pathEdges = []; empty.relations.assessmentLinks = [];
  const n = mergeVersion(d, vid, empty);
  n.entities.variants = n.entities.variants.filter((x) => x.id !== vid);
  return { ok: true, data: n };
}

/** Résumé de l'adaptation pour les documents : nom de la version, analyse des besoins, écarts justifiés. */
export interface AdaptationInfo { version: string; needs?: string; items: { text: string; why?: string }[] }
export function adaptationInfo(d: ProjectData, vid: string): AdaptationInfo | undefined {
  if (isReference(d, vid)) return undefined;
  const v = d.entities.variants.find((x) => x.id === vid);
  if (!v) return undefined;
  return { version: v.name, ...(v.needs ? { needs: v.needs } : {}), items: versionDiff(d, vid).map((x) => ({ text: x.text, ...(x.why ? { why: x.why } : {}) })) };
}
