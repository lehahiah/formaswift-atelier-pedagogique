import { SCHEMA_VERSION } from "./version.ts";
import type { ProjectData } from "./schema.ts";
import { err, type Issue } from "./issues.ts";

export type MigrationResult =
  | { ok: true; data: unknown; from: string; migrated: boolean }
  | { ok: false; error: Issue };

type Raw = Record<string, any>;
export const DEFAULT_VARIANT_ID = "v1";

/**
 * Adaptateur fixture-0.1 vers le contenu métier atelier-0.1 (voir G1 : écarts de la fixture T01).
 *  - relations source/target vers sourceId/targetId ; objectives.nodeId (1:1) vers nodeIds (N:N) ;
 *  - « criterion » (chaîne) et « criteria » (tableau) vers des entités Criterion ;
 *  - blocs `expected` ignoré et `internalNote` conservé dans project.
 */
export function fixtureToV01(f: Raw): Raw {
  const criteria: Raw[] = [];
  const assessments = (f.assessments ?? []).map((e: Raw) => {
    const labels: string[] = Array.isArray(e.criteria) ? e.criteria : typeof e.criterion === "string" ? [e.criterion] : [];
    labels.forEach((label, i) => criteria.push({ id: `${e.id}-k${i + 1}`, assessmentId: e.id, label }));
    return { id: e.id, activityId: e.activityId ?? null, objectiveIds: e.objectiveIds ?? [] };
  });
  return {
    project: {
      id: f.project.id, title: f.project.title, need: f.project.need, audience: f.project.audience,
      durationTargetMin: f.project.durationTargetMin ?? null,
      ...(f.internalNote ? { internalNote: f.internalNote } : {}),
    },
    entities: {
      nodes: f.nodes ?? [],
      objectives: (f.objectives ?? []).map((o: Raw) => ({ id: o.id, label: o.label, nodeIds: o.nodeId ? [o.nodeId] : (o.nodeIds ?? []) })),
      grains: f.grains ?? [], sequences: f.sequences ?? [], resources: f.resources ?? [], activities: f.activities ?? [],
      assessments, criteria,
    },
    relations: { nodeRelations: (f.relations ?? []).map((r: Raw) => ({ sourceId: r.source, targetId: r.target, type: r.type })) },
  };
}

/**
 * Migration atelier-0.1 vers atelier-0.2 (DEC-G2-001 et DEC-G2-002) :
 *  - une variante unique « v1 » reçoit toutes les séquences et évaluations existantes ;
 *  - `Assessment.activityId` devient `activityIds` ; `Assessment.objectiveIds` devient des `assessmentLinks`,
 *    chacun portant tous les critères de l'évaluation (la version 0.1 ne distinguait pas les critères par objectif) ;
 *  - les nouvelles collections sont créées vides. Aucune donnée n'est perdue.
 */
export function v01ToV02(d: Raw): Raw {
  const e = d.entities ?? {};
  const criteria: Raw[] = e.criteria ?? [];
  const assessments: Raw[] = e.assessments ?? [];
  return {
    project: d.project,
    entities: {
      nodes: e.nodes ?? [], objectives: e.objectives ?? [], grains: e.grains ?? [], resources: e.resources ?? [],
      variants: [{ id: DEFAULT_VARIANT_ID, name: "Variante principale" }],
      modules: [],
      sequences: (e.sequences ?? []).map((s: Raw) => ({ ...s, variantId: DEFAULT_VARIANT_ID })),
      activities: e.activities ?? [],
      assessments: assessments.map((a) => ({
        id: a.id, variantId: DEFAULT_VARIANT_ID, activityIds: a.activityId ? [a.activityId] : [],
        ...(a.durationMin !== undefined ? { durationMin: a.durationMin } : {}),
      })),
      criteria,
      scales: [], sessions: [], interventions: [], supportActions: [], adaptations: [], distancePlans: [], afestPlans: [],
    },
    relations: {
      nodeRelations: d.relations?.nodeRelations ?? [],
      assessmentLinks: assessments.flatMap((a) =>
        (a.objectiveIds ?? []).map((objectiveId: string) => ({
          assessmentId: a.id, objectiveId, criterionIds: criteria.filter((c) => c.assessmentId === a.id).map((c) => c.id),
        })),
      ),
      pathEdges: [],
    },
  };
}

/** Raccourci historique : fixture T01 vers le contenu métier courant. */
export const fixtureToAtelier = (f: Raw): ProjectData => v01ToV02(fixtureToV01(f)) as ProjectData;

/** Table des migrations : version source vers le contenu métier de la version courante. */
const MIGRATIONS: Record<string, (raw: Raw) => unknown> = {
  "fixture-0.1": (raw) => v01ToV02(fixtureToV01(raw)),
  "atelier-0.1": (raw) => v01ToV02(raw),
};

/**
 * Détecte la version du schéma et migre si possible. Une version inconnue ou sans migration
 * est refusée sans modification (le fichier d'origine reste intact côté appelant).
 */
export function migrate(raw: unknown): MigrationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    return { ok: false, error: err("JSON_NON_OBJET", "Le contenu importé n'est pas un objet JSON de projet.") };
  const version = (raw as Raw).schemaVersion;
  if (typeof version !== "string") return { ok: false, error: err("VERSION_ABSENTE", "Champ schemaVersion absent : fichier non reconnu.") };
  if (version === SCHEMA_VERSION) return { ok: true, data: raw, from: version, migrated: false };
  const step = MIGRATIONS[version];
  if (!step) return { ok: false, error: err("VERSION_INCOMPATIBLE", `Version de schéma « ${version} » inconnue : aucune migration disponible vers ${SCHEMA_VERSION}.`) };
  return { ok: true, data: step(raw as Raw), from: version, migrated: true };
}
