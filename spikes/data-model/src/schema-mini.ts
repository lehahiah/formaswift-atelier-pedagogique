/**
 * Variante du schéma « atelier-0.1 » écrite avec `zod/mini` (preuve de DEC-G1-008).
 * Même contenu que schema.ts ; seul change le style d'écriture (fonctions plutôt que méthodes chaînées).
 */
import * as z from "zod/mini";
import { SCHEMA_VERSION } from "./version.ts";

const Id = z.string().check(z.minLength(1));
const Minutes = z.nullable(z.int().check(z.minimum(0)));
const Str1 = z.string().check(z.minLength(1));

export const ProjectSchemaMini = z.object({
  id: Id, title: Str1,
  need: z.optional(z.string()), audience: z.optional(z.string()),
  durationTargetMin: z.optional(Minutes), internalNote: z.optional(z.string()),
});
const NodeSchema = z.object({
  id: Id, label: Str1,
  type: z.optional(z.enum(["competence", "composante", "savoir", "savoir-faire", "comportement", "objectif", "prerequis"])),
});
const NodeRelationSchema = z.object({ sourceId: Id, targetId: Id, type: z.enum(["decompose", "requires", "contributes"]), justification: z.optional(z.string()) });
const ObjectiveSchema = z.object({ id: Id, label: Str1, nodeIds: z.array(Id) });
const GrainSchema = z.object({ id: Id, title: z.optional(z.string()), indicativeDurationMin: z.optional(Minutes), objectiveIds: z.array(Id) });
const SequenceSchema = z.object({ id: Id, title: Str1, grainIds: z.array(Id) });
const ResourceSchema = z.object({ id: Id, title: Str1 });
const ActivitySchema = z.object({ id: Id, sequenceId: Id, title: Str1, durationMin: Minutes, objectiveIds: z.array(Id), resourceIds: z.array(Id) });
const AssessmentSchema = z.object({ id: Id, activityId: z.nullable(Id), durationMin: z.optional(Minutes), objectiveIds: z.array(Id) });
const CriterionSchema = z.object({ id: Id, assessmentId: Id, label: Str1 });

export const ProjectDataSchemaMini = z.object({
  project: ProjectSchemaMini,
  entities: z.object({
    nodes: z.array(NodeSchema), objectives: z.array(ObjectiveSchema), grains: z.array(GrainSchema), sequences: z.array(SequenceSchema),
    resources: z.array(ResourceSchema), activities: z.array(ActivitySchema), assessments: z.array(AssessmentSchema), criteria: z.array(CriterionSchema),
  }),
  relations: z.object({ nodeRelations: z.array(NodeRelationSchema) }),
});

export const EnvelopeSchemaMini = z.extend(ProjectDataSchemaMini, {
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string(),
  exportedAt: z.string(),
  provenance: z.optional(z.object({ source: z.string() })),
  checksum: z.optional(z.string().check(z.regex(/^[0-9a-f]{64}$/))),
});
