import { SCHEMA_VERSION } from "./version.ts";
import type { ProjectData } from "./schema.ts";
import { err, type Issue } from "./issues.ts";

export type MigrationResult =
  | { ok: true; data: unknown; from: string; migrated: boolean }
  | { ok: false; error: Issue };

type Raw = Record<string, any>;

/**
 * Adaptateur fixture-0.1 → atelier-0.1.
 * Écarts constatés dans T01_fixture.json (voir G1_FAISABILITE) :
 *  - relations source/target → sourceId/targetId ;
 *  - objectives.nodeId (1:1) → nodeIds (N:N) ;
 *  - assessments : « criterion » (chaîne) et « criteria » (tableau) coexistent → entités Criterion ;
 *  - bloc « expected » et « internalNote » hors modèle : expected est ignoré, internalNote conservé dans project.
 */
export function fixtureToAtelier(f: Raw): ProjectData {
  const criteria: ProjectData["entities"]["criteria"] = [];
  const assessments = (f.assessments ?? []).map((e: Raw) => {
    const labels: string[] = Array.isArray(e.criteria) ? e.criteria : typeof e.criterion === "string" ? [e.criterion] : [];
    labels.forEach((label, i) => criteria.push({ id: `${e.id}-k${i + 1}`, assessmentId: e.id, label }));
    return { id: e.id, activityId: e.activityId ?? null, objectiveIds: e.objectiveIds ?? [] };
  });
  return {
    project: {
      id: f.project.id,
      title: f.project.title,
      need: f.project.need,
      audience: f.project.audience,
      durationTargetMin: f.project.durationTargetMin ?? null,
      ...(f.internalNote ? { internalNote: f.internalNote } : {}),
    },
    entities: {
      nodes: f.nodes ?? [],
      objectives: (f.objectives ?? []).map((o: Raw) => ({ id: o.id, label: o.label, nodeIds: o.nodeId ? [o.nodeId] : (o.nodeIds ?? []) })),
      grains: f.grains ?? [],
      sequences: f.sequences ?? [],
      resources: f.resources ?? [],
      activities: f.activities ?? [],
      assessments,
      criteria,
    },
    relations: {
      nodeRelations: (f.relations ?? []).map((r: Raw) => ({ sourceId: r.source, targetId: r.target, type: r.type })),
    },
  };
}

/** Table des migrations disponibles : version source → fonction de passage vers la version courante. */
const MIGRATIONS: Record<string, (raw: Raw) => unknown> = {
  "fixture-0.1": (raw) => fixtureToAtelier(raw),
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
