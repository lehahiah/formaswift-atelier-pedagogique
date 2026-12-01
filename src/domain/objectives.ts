import type { ProjectData } from "./schema.ts";
import { newId } from "./project.ts";

/**
 * Objectifs et grains (F03). Un objectif décrit un résultat observable ; un grain est un élément d'apprentissage réutilisable.
 * Les liens sont plusieurs-à-plusieurs et explicites : objectif ↔ compétences (nœuds), grain ↔ objectifs.
 * Aucune opération ne supprime en cascade : on DÉTACHE, après aperçu des dépendants (R11).
 */
export type OpResult = { ok: true; data: ProjectData } | { ok: false; reason: string };
type IdResult = OpResult & { id?: string };
const clone = (d: ProjectData): ProjectData => structuredClone(d);
const uniq = <T,>(xs: T[]) => [...new Set(xs)];

/* ---------- Objectifs ---------- */

export function addObjective(d: ProjectData, label: string, nodeIds: string[] = [], id?: string): IdResult {
  const text = label.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const missing = nodeIds.find((n) => !d.entities.nodes.some((x) => x.id === n));
  if (missing) return { ok: false, reason: `Compétence « ${missing} » introuvable.` };
  const oid = id ?? newId("o");
  if (d.entities.objectives.some((o) => o.id === oid)) return { ok: false, reason: `Identifiant « ${oid} » déjà utilisé.` };
  const next = clone(d);
  next.entities.objectives.push({ id: oid, label: text, nodeIds: uniq(nodeIds) });
  return { ok: true, data: next, id: oid };
}

export function renameObjective(d: ProjectData, id: string, label: string): OpResult {
  const text = label.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const next = clone(d);
  const o = next.entities.objectives.find((x) => x.id === id);
  if (!o) return { ok: false, reason: `Objectif « ${id} » introuvable.` };
  o.label = text;
  return { ok: true, data: next };
}

/** Lie ou délie un objectif et une compétence (nœud). Un objectif peut avoir plusieurs compétences, ou aucune. */
export function setObjectiveNode(d: ProjectData, objectiveId: string, nodeId: string, linked: boolean): OpResult {
  const next = clone(d);
  const o = next.entities.objectives.find((x) => x.id === objectiveId);
  if (!o) return { ok: false, reason: `Objectif « ${objectiveId} » introuvable.` };
  if (!next.entities.nodes.some((n) => n.id === nodeId)) return { ok: false, reason: `Compétence « ${nodeId} » introuvable.` };
  o.nodeIds = linked ? uniq([...o.nodeIds, nodeId]) : o.nodeIds.filter((n) => n !== nodeId);
  return { ok: true, data: next };
}

export interface ObjectiveDeletePreview {
  objectiveId: string;
  grainIds: string[];
  activityIds: string[];
  assessmentIds: string[];
  adaptationIds: string[];
  /** Vrai si au moins un élément dépend de l'objectif : confirmation requise. */
  hasDependents: boolean;
}

/** Aperçu des dépendants AVANT toute suppression. N'écrit rien. */
export function previewDeleteObjective(d: ProjectData, id: string): ObjectiveDeletePreview {
  const grainIds = d.entities.grains.filter((g) => g.objectiveIds.includes(id)).map((g) => g.id);
  const activityIds = d.entities.activities.filter((a) => a.objectiveIds.includes(id)).map((a) => a.id);
  const assessmentIds = uniq(d.relations.assessmentLinks.filter((l) => l.objectiveId === id).map((l) => l.assessmentId));
  const adaptationIds = d.entities.adaptations.filter((a) => a.objectiveIds.includes(id)).map((a) => a.id);
  return { objectiveId: id, grainIds, activityIds, assessmentIds, adaptationIds, hasDependents: grainIds.length + activityIds.length + assessmentIds.length + adaptationIds.length > 0 };
}

/**
 * Supprime un objectif en DÉTACHANT ses liens : les grains, activités, évaluations et adaptations restent (sans cet objectif).
 * Refusée sans confirmation s'il a des dépendants.
 */
export function deleteObjective(d: ProjectData, id: string, opts: { confirmed?: boolean } = {}): OpResult & { preview: ObjectiveDeletePreview } {
  const preview = previewDeleteObjective(d, id);
  if (!d.entities.objectives.some((o) => o.id === id)) return { ok: false, reason: `Objectif « ${id} » introuvable.`, preview };
  if (preview.hasDependents && !opts.confirmed) return { ok: false, reason: "Confirmation requise : des éléments dépendent de cet objectif.", preview };
  const next = clone(d);
  next.entities.objectives = next.entities.objectives.filter((o) => o.id !== id);
  for (const g of next.entities.grains) g.objectiveIds = g.objectiveIds.filter((x) => x !== id);
  for (const a of next.entities.activities) a.objectiveIds = a.objectiveIds.filter((x) => x !== id);
  for (const a of next.entities.adaptations) a.objectiveIds = a.objectiveIds.filter((x) => x !== id);
  next.relations.assessmentLinks = next.relations.assessmentLinks.filter((l) => l.objectiveId !== id);
  return { ok: true, data: next, preview };
}

/* ---------- Grains ---------- */

export function addGrain(d: ProjectData, title: string, objectiveIds: string[] = [], id?: string): IdResult {
  const text = title.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const missing = objectiveIds.find((o) => !d.entities.objectives.some((x) => x.id === o));
  if (missing) return { ok: false, reason: `Objectif « ${missing} » introuvable.` };
  const gid = id ?? newId("g");
  if (d.entities.grains.some((g) => g.id === gid)) return { ok: false, reason: `Identifiant « ${gid} » déjà utilisé.` };
  const next = clone(d);
  next.entities.grains.push({ id: gid, title: text, objectiveIds: uniq(objectiveIds) });
  return { ok: true, data: next, id: gid };
}

export function renameGrain(d: ProjectData, id: string, title: string): OpResult {
  const text = title.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const next = clone(d);
  const g = next.entities.grains.find((x) => x.id === id);
  if (!g) return { ok: false, reason: `Grain « ${id} » introuvable.` };
  g.title = text;
  return { ok: true, data: next };
}

/** Lie ou délie un grain et un objectif. Un grain peut servir plusieurs objectifs (réutilisable). */
export function setGrainObjective(d: ProjectData, grainId: string, objectiveId: string, linked: boolean): OpResult {
  const next = clone(d);
  const g = next.entities.grains.find((x) => x.id === grainId);
  if (!g) return { ok: false, reason: `Grain « ${grainId} » introuvable.` };
  if (!next.entities.objectives.some((o) => o.id === objectiveId)) return { ok: false, reason: `Objectif « ${objectiveId} » introuvable.` };
  g.objectiveIds = linked ? uniq([...g.objectiveIds, objectiveId]) : g.objectiveIds.filter((o) => o !== objectiveId);
  return { ok: true, data: next };
}

/** Durée indicative d'un grain : facultative, jamais additionnée aux durées d'activités. null = inconnue. */
export function setGrainIndicativeDuration(d: ProjectData, grainId: string, minutes: number | null): OpResult {
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0)) return { ok: false, reason: "La durée indicative doit être un nombre entier de minutes, ou vide." };
  const next = clone(d);
  const g = next.entities.grains.find((x) => x.id === grainId);
  if (!g) return { ok: false, reason: `Grain « ${grainId} » introuvable.` };
  g.indicativeDurationMin = minutes;
  return { ok: true, data: next };
}

export interface GrainDeletePreview { grainId: string; sequenceIds: string[]; hasDependents: boolean }
export const previewDeleteGrain = (d: ProjectData, id: string): GrainDeletePreview => {
  const sequenceIds = d.entities.sequences.filter((s) => s.grainIds.includes(id)).map((s) => s.id);
  return { grainId: id, sequenceIds, hasDependents: sequenceIds.length > 0 };
};

/** Supprime un grain en le DÉTACHANT des séquences (qui restent). Confirmation requise s'il est utilisé. */
export function deleteGrain(d: ProjectData, id: string, opts: { confirmed?: boolean } = {}): OpResult & { preview: GrainDeletePreview } {
  const preview = previewDeleteGrain(d, id);
  if (!d.entities.grains.some((g) => g.id === id)) return { ok: false, reason: `Grain « ${id} » introuvable.`, preview };
  if (preview.hasDependents && !opts.confirmed) return { ok: false, reason: "Confirmation requise : des séquences utilisent ce grain.", preview };
  const next = clone(d);
  next.entities.grains = next.entities.grains.filter((g) => g.id !== id);
  for (const s of next.entities.sequences) s.grainIds = s.grainIds.filter((x) => x !== id);
  return { ok: true, data: next, preview };
}

/* ---------- Suggestions (R06) : explicables, facultatives, jamais bloquantes ---------- */

export interface Advice {
  code: "OBJECTIF_VAGUE" | "OBJECTIF_MULTIPLE" | "OBJECTIF_TROP_COURT";
  /** Ce que l'on suggère. */
  message: string;
  /** Pourquoi : la règle appliquée, en clair, pour que la personne puisse la contester. */
  reason: string;
  /** Pistes de reformulation (verbes d'action observables). */
  verbs?: string[];
  /** Découpage proposé quand l'objectif semble en contenir plusieurs. */
  split?: string[];
}

export const NON_OBSERVABLE_VERBS = ["comprendre", "connaître", "connaitre", "savoir", "maîtriser", "maitriser", "apprécier", "apprecier", "être sensibilisé", "etre sensibilise", "se familiariser", "s'imprégner", "appréhender", "apprehender", "découvrir", "decouvrir"];
export const OBSERVABLE_VERBS = ["identifier", "classer", "reformuler", "rédiger", "calculer", "réaliser", "présenter", "comparer", "justifier", "appliquer", "choisir", "expliquer"];
const looksLikeInfinitive = (w: string) => /^[a-zàâçéèêëîïôûùüÿœ'-]{4,}(er|ir|re|oir)$/i.test(w.replace(/^(se|s'|d'|de)\s*/i, ""));

/**
 * Conseils sur l'intitulé d'un objectif. Heuristiques simples, lisibles et contestables :
 *  - verbe peu observable en tête (comprendre, connaître…) ;
 *  - deux actions reliées par « et » (« Identifier … et reformuler … ») ;
 *  - intitulé très court.
 * Ne déduit JAMAIS un niveau cognitif d'un verbe isolé : on parle d'observabilité, pas de niveau.
 */
export function adviseObjective(label: string): Advice[] {
  const text = label.trim().replace(/\s+/g, " ");
  if (!text) return [];
  const out: Advice[] = [];
  const lower = text.toLowerCase();
  const vague = NON_OBSERVABLE_VERBS.find((v) => lower === v || lower.startsWith(`${v} `) || lower.startsWith(`${v}'`));
  if (vague) {
    out.push({
      code: "OBJECTIF_VAGUE",
      message: "Reformulez avec un verbe d'action observable : qu'est-ce que l'apprenant fera, et que l'on pourra constater ?",
      reason: `L'intitulé commence par « ${vague} », un verbe qui décrit un état intérieur difficile à constater. Un verbe d'action permet de prévoir une preuve.`,
      verbs: OBSERVABLE_VERBS,
    });
  }
  const parts = text.split(/\s+et\s+/i);
  if (parts.length >= 2 && parts.every((p) => looksLikeInfinitive(p.trim().split(" ")[0] ?? ""))) {
    out.push({
      code: "OBJECTIF_MULTIPLE",
      message: "Cet objectif semble en contenir plusieurs : vous pouvez le scinder, ou le garder si les deux actions forment un seul geste professionnel.",
      reason: `L'intitulé relie ${parts.length} actions par « et » (${parts.map((p) => p.trim().split(" ")[0]).join(", ")}). Chacune pourrait demander sa propre preuve.`,
      split: parts.map((p) => { const t = p.trim(); return t.charAt(0).toUpperCase() + t.slice(1); }),
    });
  }
  if (text.split(" ").length < 3) {
    out.push({
      code: "OBJECTIF_TROP_COURT",
      message: "Précisez le résultat attendu et, si utile, les conditions de réalisation.",
      reason: "L'intitulé compte moins de trois mots : il décrit rarement un résultat observable complet.",
    });
  }
  return out;
}
