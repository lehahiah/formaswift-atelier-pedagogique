import type { ProjectData } from "./schema.ts";
import { computeDuration, defaultVariantId } from "./compute.ts";

export const DEFAULT_VARIANT_NAME = "Variante principale";

/** Identifiant opaque et unique (UUID v4 via Web Crypto, dispo dans Node 22 et les navigateurs). */
export const newId = (prefix: string): string => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** Nouveau projet vide et valide : une seule variante, aucune donnée inventée. */
export function createProject(input: { title: string; need?: string; audience?: string }, makeId: (prefix: string) => string = newId): ProjectData {
  const title = input.title.trim();
  if (!title) throw new Error("Le titre du projet est obligatoire.");
  return {
    project: {
      id: makeId("p"), title,
      ...(input.need?.trim() ? { need: input.need.trim() } : {}),
      ...(input.audience?.trim() ? { audience: input.audience.trim() } : {}),
      durationTargetMin: null,
    },
    entities: {
      nodes: [], objectives: [], grains: [], resources: [],
      variants: [{ id: makeId("v"), name: DEFAULT_VARIANT_NAME }],
      modules: [], sequences: [], activities: [], assessments: [], criteria: [], scales: [],
      sessions: [], interventions: [], supportActions: [], adaptations: [], distancePlans: [], afestPlans: [],
    },
    relations: { nodeRelations: [], assessmentLinks: [], pathEdges: [] },
  };
}

/** Une clé désigne un identifiant ou une référence : `id`, ou un nom finissant par `Id` ou `Ids` (convention du schéma). */
const isIdKey = (k: string) => k === "id" || /Ids?$/.test(k);

/**
 * Copie d'un projet avec remappage cohérent de TOUS les identifiants internes (Modele_Donnees : duplication).
 * Seules les clés d'identifiant sont réécrites : un libellé qui ressemble à un identifiant n'est jamais touché.
 * Le projet source n'est pas modifié ; le résultat doit rester valide (vérifié par les tests).
 */
export function duplicateProject(d: ProjectData, opts: { title?: string; makeId?: (prefix: string) => string } = {}): ProjectData {
  const makeId = opts.makeId ?? newId;
  const map = new Map<string, string>();
  const idOf = (old: string, prefix: string) => map.get(old) ?? (map.set(old, makeId(prefix)), map.get(old)!);
  // 1. attribue un nouvel identifiant à chaque entité (collection par collection, préfixe lisible)
  const prefixes: [unknown[], string][] = [
    [d.entities.nodes, "n"], [d.entities.objectives, "o"], [d.entities.grains, "g"], [d.entities.resources, "r"], [d.entities.variants, "v"],
    [d.entities.modules, "m"], [d.entities.sequences, "s"], [d.entities.activities, "a"], [d.entities.assessments, "e"], [d.entities.criteria, "k"],
    [d.entities.scales, "sc"], [d.entities.sessions, "se"], [d.entities.interventions, "i"], [d.entities.supportActions, "sa"],
    [d.entities.adaptations, "ad"], [d.relations.pathEdges, "pe"],
  ];
  idOf(d.project.id, "p");
  for (const [items, prefix] of prefixes) for (const it of items as { id: string }[]) idOf(it.id, prefix);
  // 2. réécrit les clés d'identifiant, y compris dans les tableaux ; ce qui n'est pas connu reste tel quel (l'orphelin sera refusé par la validation)
  const rewrite = (value: unknown, key?: string): unknown => {
    if (Array.isArray(value)) return value.map((v) => rewrite(v, key));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v, k)]));
    if (typeof value === "string" && key && isIdKey(key)) return map.get(value) ?? value;
    return value;
  };
  const copy = rewrite(structuredClone(d)) as ProjectData;
  if (opts.title?.trim()) copy.project.title = opts.title.trim();
  return copy;
}

export interface ProjectSummary {
  nodes: number; objectives: number; variants: number; activities: number; resources: number; assessments: number;
  durationLabel: string; durationComplete: boolean;
}

const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`);

/** Synthèse affichable de la première variante ; vide si rien n'est planifié. */
export function summarizeProject(d: ProjectData): ProjectSummary {
  const dur = computeDuration(d, defaultVariantId(d));
  return {
    nodes: d.entities.nodes.length, objectives: d.entities.objectives.length, variants: d.entities.variants.length,
    activities: d.entities.activities.length, resources: d.entities.resources.length, assessments: d.entities.assessments.length,
    durationLabel: dur.paths.every((p) => p.activityIds.length === 0) ? "Aucune activité" : dur.hasAlternatives ? `${fmt(dur.minMin)} à ${fmt(dur.maxMin)}` : fmt(dur.maxMin),
    durationComplete: dur.complete,
  };
}
