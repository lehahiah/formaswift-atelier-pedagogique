/**
 * Précisions d'un objectif (G2-25) : conditions de réalisation, critère de réussite, niveau de Bloom choisi, vérification SMART.
 * Modèle classique en trois parties (ce que la personne fait, dans quelles conditions, avec quel critère de réussite).
 * La vérification SMART est cochée par le concepteur : l'atelier dit seulement ce qu'il constate, il ne coche jamais à sa place.
 * Domaine pur : aucune dépendance à Next ni à React.
 */
import type { ProjectData } from "./schema.ts";
import type { Objective } from "./schema.ts";
import { bloomLevelOf, BLOOM_LEVELS } from "./bloom.ts";
import { computeDuration } from "./compute.ts";
import { addAssessment, addCriterion, setAssessmentObjective } from "./scenario.ts";
import type { OpResult } from "./objectives.ts";

export type SmartKey = "specific" | "measurable" | "achievable" | "relevant" | "timebound";
export const SMART_KEYS: readonly { key: SmartKey; name: string; hint: string }[] = [
  { key: "specific", name: "Spécifique", hint: "Un seul comportement, précis" },
  { key: "measurable", name: "Mesurable", hint: "Un critère de réussite est écrit" },
  { key: "achievable", name: "Atteignable", hint: "Réaliste pour ce public et cette durée" },
  { key: "relevant", name: "Pertinent", hint: "Lié à un besoin du poste ou du public" },
  { key: "timebound", name: "Temporel", hint: "Délai ou durée connus" },
];

export interface ObjectiveDetailsPatch { conditions?: string; successCriterion?: string; bloomLevel?: number | null; smart?: Partial<Record<SmartKey, boolean>> }

const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;

/** Met à jour les précisions d'un objectif. Un texte vide ou un niveau nul retire le champ (rien n'est gardé « vide »). */
export function updateObjectiveDetails(d: ProjectData, id: string, patch: ObjectiveDetailsPatch): OpResult {
  const i = d.entities.objectives.findIndex((o) => o.id === id);
  if (i < 0) return { ok: false, reason: `Objectif « ${id} » introuvable.` };
  if (patch.bloomLevel !== undefined && patch.bloomLevel !== null && !(Number.isInteger(patch.bloomLevel) && patch.bloomLevel >= 1 && patch.bloomLevel <= 6)) return { ok: false, reason: "Le niveau de Bloom va de 1 à 6." };
  const next = structuredClone(d);
  const o = next.entities.objectives[i]! as Objective & Record<string, unknown>;
  for (const k of ["conditions", "successCriterion"] as const) {
    if (patch[k] === undefined) continue;
    const t = patch[k]!.trim();
    if (t) o[k] = t; else delete o[k];
  }
  if (patch.bloomLevel !== undefined) { if (patch.bloomLevel === null) delete o.bloomLevel; else o.bloomLevel = patch.bloomLevel; }
  if (patch.smart) {
    const s = { ...(o.smart ?? {}), ...patch.smart };
    for (const k of Object.keys(s) as SmartKey[]) if (!s[k]) delete s[k];
    if (Object.keys(s).length) o.smart = s; else delete o.smart;
  }
  return { ok: true, data: next };
}

/** Niveau de Bloom de l'objectif : celui choisi par le concepteur, sinon celui du verbe s'il est dans la liste, sinon null. */
export function objectiveLevel(o: Objective): { level: number; name: string; chosen: boolean } | null {
  if (o.bloomLevel) return { level: o.bloomLevel, name: BLOOM_LEVELS[o.bloomLevel - 1]!.name, chosen: true };
  const b = bloomLevelOf(o.label);
  return b ? { level: b.level, name: b.name, chosen: false } : null;
}

/** Ce que l'atelier constate pour chaque lettre de SMART (aide au concepteur ; null quand l'atelier ne peut pas en juger). */
export function smartObservations(d: ProjectData, o: Objective): Record<SmartKey, string | null> {
  const dur = computeDuration(d);
  const twoVerbs = /\b\w+(?:er|ir|re)\s+(?:[^,]*\s)?et\s+(?:de\s+|d['’])?\w+(?:er|ir|re)\b/i.test(o.label);
  return {
    specific: twoVerbs ? "L'intitulé semble contenir deux comportements" : null,
    measurable: o.successCriterion ? "Un critère de réussite est écrit" : "Aucun critère de réussite écrit",
    achievable: null,
    relevant: null,
    timebound: dur.complete && dur.maxMin > 0 ? `Durée des activités connue (${hm(dur.maxMin)})` : "Durée des activités incomplète",
  };
}

/** Bilan SMART pour les documents : nombre de lettres cochées et lettres à revoir. */
export function smartSummary(o: Objective): { checked: number; missing: string[] } {
  const s = o.smart ?? {};
  return { checked: SMART_KEYS.filter((k) => s[k.key]).length, missing: SMART_KEYS.filter((k) => !s[k.key]).map((k) => k.name.toLowerCase()) };
}

/**
 * Fait du critère de réussite d'un objectif un critère d'évaluation : dans la première évaluation reliée à cet objectif,
 * ou dans une nouvelle évaluation créée et reliée à lui. Refusé s'il n'y a pas de critère de réussite ou s'il existe déjà dans cette évaluation.
 */
export function successToCriterion(d: ProjectData, objectiveId: string): OpResult & { assessmentId?: string; created?: boolean } {
  const o = d.entities.objectives.find((x) => x.id === objectiveId);
  if (!o) return { ok: false, reason: `Objectif « ${objectiveId} » introuvable.` };
  const label = o.successCriterion?.trim();
  if (!label) return { ok: false, reason: "Écrivez d'abord le critère de réussite de cet objectif." };
  let cur = d;
  let aid = d.relations.assessmentLinks.find((l) => l.objectiveId === objectiveId)?.assessmentId;
  let created = false;
  if (!aid) {
    const e = addAssessment(cur, null); if (!e.ok) return e; cur = e.data; aid = e.id!;
    const l = setAssessmentObjective(cur, aid, objectiveId, true); if (!l.ok) return l; cur = l.data; created = true;
  } else if (cur.entities.criteria.some((c) => c.assessmentId === aid && c.label.trim().toLowerCase() === label.toLowerCase())) {
    return { ok: false, reason: "Ce critère figure déjà dans l'évaluation de cet objectif." };
  }
  const c = addCriterion(cur, aid, label); if (!c.ok) return c;
  return { ok: true, data: c.data, assessmentId: aid, created };
}
