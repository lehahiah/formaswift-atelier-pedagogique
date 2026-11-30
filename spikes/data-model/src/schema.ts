/**
 * Schéma exécutable et versionné "atelier-0.1" (spike G1-01).
 * Source : Modele_Donnees V0.1 + addendum du cahier V0.2 + T01_fixture.json.
 * Choix G1 : les tables de liaison N:N sont portées par des tableaux d'identifiants
 * (voir docs/decisions/DEC-G1-003). L'ordre des tableaux fait foi pour l'ordre d'affichage.
 */
import { z } from "zod";

import { SCHEMA_VERSION } from "./version.ts";
export { SCHEMA_VERSION };

const Id = z.string().min(1, "identifiant vide");
/** Durée en minutes entières. null = inconnue (jamais zéro implicite, règle R01/R03). */
const Minutes = z.number().int().min(0).nullable();

export const ProjectSchema = z.object({
  id: Id,
  title: z.string().min(1),
  need: z.string().optional(),
  audience: z.string().optional(),
  durationTargetMin: Minutes.optional(),
  /** Note interne concepteur : jamais exportée vers l'apprenant (R15, T12). */
  internalNote: z.string().optional(),
});

export const NodeSchema = z.object({
  id: Id,
  label: z.string().min(1),
  type: z
    .enum(["competence", "composante", "savoir", "savoir-faire", "comportement", "objectif", "prerequis"])
    .optional(),
});

export const NodeRelationSchema = z.object({
  sourceId: Id,
  targetId: Id,
  type: z.enum(["decompose", "requires", "contributes"]),
  justification: z.string().optional(),
});

export const ObjectiveSchema = z.object({
  id: Id,
  label: z.string().min(1),
  nodeIds: z.array(Id),
});

export const GrainSchema = z.object({
  id: Id,
  title: z.string().optional(),
  /** Durée indicative : jamais additionnée aux durées d'activités (règle du modèle). */
  indicativeDurationMin: Minutes.optional(),
  objectiveIds: z.array(Id),
});

export const SequenceSchema = z.object({
  id: Id,
  title: z.string().min(1),
  grainIds: z.array(Id),
});

export const ResourceSchema = z.object({
  id: Id,
  title: z.string().min(1),
});

export const ActivitySchema = z.object({
  id: Id,
  sequenceId: Id,
  title: z.string().min(1),
  durationMin: Minutes,
  objectiveIds: z.array(Id),
  resourceIds: z.array(Id),
});

export const AssessmentSchema = z.object({
  id: Id,
  /** Évaluation intégrée à une activité : sa durée n'est jamais recomptée (R02, T07). */
  activityId: Id.nullable(),
  /** Durée propre, uniquement pour une évaluation autonome planifiée. */
  durationMin: Minutes.optional(),
  objectiveIds: z.array(Id),
});

export const CriterionSchema = z.object({
  id: Id,
  assessmentId: Id,
  label: z.string().min(1),
});

export const EntitiesSchema = z.object({
  nodes: z.array(NodeSchema),
  objectives: z.array(ObjectiveSchema),
  grains: z.array(GrainSchema),
  sequences: z.array(SequenceSchema),
  resources: z.array(ResourceSchema),
  activities: z.array(ActivitySchema),
  assessments: z.array(AssessmentSchema),
  criteria: z.array(CriterionSchema),
});

export const RelationsSchema = z.object({
  nodeRelations: z.array(NodeRelationSchema),
});

/** Contenu métier du projet (ce qui est signé par la somme de contrôle). */
export const ProjectDataSchema = z.object({
  project: ProjectSchema,
  entities: EntitiesSchema,
  relations: RelationsSchema,
});

/** Enveloppe d'export JSON (Modele_Donnees : schemaVersion, appVersion, exportedAt, ...). */
export const EnvelopeSchema = ProjectDataSchema.extend({
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string(),
  exportedAt: z.string(),
  provenance: z.object({ source: z.string() }).optional(),
  /** SHA-256 hexadécimal du contenu métier canonique. */
  checksum: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

export type Project = z.infer<typeof ProjectSchema>;
export type ProjectData = z.infer<typeof ProjectDataSchema>;
export type Envelope = z.infer<typeof EnvelopeSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type Objective = z.infer<typeof ObjectiveSchema>;
