/**
 * RÉFÉRENCE : schéma « atelier-0.2 » écrit avec `zod` complet (G2-01).
 * **Ne pas importer en production** (454 Ko minifiés) : le code de production utilise `schema.ts`, qui réexporte la variante
 * `zod/mini` (`schema-mini.ts`). Ce fichier ne sert qu'au test d'équivalence (`schema-mini.test.ts`).
 *
 * Schéma exécutable et versionné « atelier-0.2 » (G2-01).
 * Sources : Modele_Donnees V0.1 + addendum du cahier V0.2 + spécifications d'organisation, d'évaluation et d'accompagnement.
 * Décisions : DEC-G2-001 (liens), DEC-G2-002 (variantes), DEC-G2-003 (parcours). Compatibilité : migration depuis atelier-0.1.
 *
 * Règles de conception :
 * - Partagé entre variantes : nœuds, objectifs, grains, ressources. Propre à une variante : modules, séquences,
 *   activités, évaluations, parcours, sessions, interventions, accompagnement, plans FOAD et AFEST.
 * - Les liens plusieurs-à-plusieurs sans donnée propre restent des tableaux d'identifiants ; ceux qui portent une
 *   donnée (évaluation, objectif, critères) sont des entités explicites (`assessmentLinks`).
 * - Une durée inconnue vaut `null` (jamais zéro implicite). L'ordre des tableaux fait foi pour l'affichage.
 */
import { z } from "zod";
import { SCHEMA_VERSION } from "./version.ts";
import { INTERVENTION_CATEGORIES, INTERVENTION_UNITS, LOCATIONS, SITUATIONS, SUPPORT_FUNCTIONS, SYNCHRONIZATIONS } from "./constants.ts";
export { INTERVENTION_CATEGORIES, INTERVENTION_UNITS, LOCATIONS, SITUATIONS, SUPPORT_FUNCTIONS, SYNCHRONIZATIONS };
export { SCHEMA_VERSION };

const Id = z.string().min(1, "identifiant vide");
/** Durée en minutes entières. null = inconnue (règles R01 et R03). */
const Minutes = z.number().int().min(0).nullable();
const Ids = z.array(Id);
const Tri = z.boolean().nullable(); // oui, non, inconnu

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
  type: z.enum(["competence", "composante", "savoir", "savoir-faire", "comportement", "objectif", "prerequis"]).optional(),
});

export const NodeRelationSchema = z.object({
  sourceId: Id,
  targetId: Id,
  type: z.enum(["decompose", "requires", "contributes"]),
  justification: z.string().optional(),
});

export const ObjectiveSchema = z.object({ id: Id, label: z.string().min(1), nodeIds: Ids });

export const GrainSchema = z.object({
  id: Id,
  title: z.string().optional(),
  /** Durée indicative : jamais additionnée aux durées d'activités. */
  indicativeDurationMin: Minutes.optional(),
  objectiveIds: Ids,
});

export const ResourceSchema = z.object({ id: Id, title: z.string().min(1) });

/** Variante d'un scénario (F13). Les objectifs et ressources du projet sont communs à toutes les variantes. */
export const VariantSchema = z.object({
  id: Id,
  name: z.string().min(1),
  hypotheses: z.string().optional(),
  status: z.enum(["brouillon", "retenue", "abandonnee"]).optional(),
});

export const ModuleSchema = z.object({ id: Id, variantId: Id, title: z.string().min(1) });

export const SequenceSchema = z.object({
  id: Id,
  variantId: Id,
  moduleId: Id.nullable().optional(),
  title: z.string().min(1),
  grainIds: Ids,
});


export const ActivitySchema = z.object({
  id: Id,
  sequenceId: Id,
  title: z.string().min(1),
  durationMin: Minutes,
  objectiveIds: Ids,
  resourceIds: Ids,
  /** Dimensions indépendantes ; absent ou null = inconnu (jamais déduit). */
  location: z.enum(LOCATIONS).nullable().optional(),
  synchronization: z.enum(SYNCHRONIZATIONS).nullable().optional(),
  situation: z.enum(SITUATIONS).nullable().optional(),
});

export const AssessmentSchema = z.object({
  id: Id,
  variantId: Id,
  /** Vide : évaluation autonome (occurrence propre). Sinon intégrée aux activités listées : durée jamais recomptée. */
  activityIds: Ids,
  /** Durée propre, comptée uniquement pour une évaluation autonome. */
  durationMin: Minutes.optional(),
});

export const ScaleSchema = z.object({
  id: Id,
  levels: z.array(z.string().min(1)).min(2),
  decisionRule: z.string().optional(),
});

export const CriterionSchema = z.object({
  id: Id,
  assessmentId: Id,
  label: z.string().min(1),
  indicator: z.string().optional(),
  expectedLevel: z.string().optional(),
  scaleId: Id.nullable().optional(),
});

/** Lien explicite évaluation, objectif et critères applicables (AssessmentLink du modèle V0.1). */
export const AssessmentLinkSchema = z.object({ assessmentId: Id, objectiveId: Id, criterionIds: Ids });

/** Arête de parcours : graphe orienté entre activités d'une même variante (alternatives non cumulées). */
export const PathEdgeSchema = z.object({
  id: Id,
  variantId: Id,
  sourceActivityId: Id,
  targetActivityId: Id,
  condition: z.string().optional(),
  group: z.string().optional(),
});

export const SessionSchema = z.object({
  id: Id,
  variantId: Id,
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  capacity: z.number().int().min(1).nullable().optional(),
  breaksMin: Minutes.optional(),
  activityIds: Ids,
});


/** Charge d'un intervenant : distincte de la durée apprenant (R13). */
export const InterventionSchema = z.object({
  id: Id,
  variantId: Id,
  role: z.string().min(1),
  category: z.enum(INTERVENTION_CATEGORIES),
  durationMin: z.number().int().min(0),
  unit: z.enum(INTERVENTION_UNITS),
  /** Effectif concerné : multiplie uniquement les tâches unitaires (par apprenant). */
  headcount: z.number().int().min(1),
  activityId: Id.nullable().optional(),
  sessionId: Id.nullable().optional(),
});


export const SupportActionSchema = z.object({
  id: Id,
  variantId: Id,
  fn: z.enum(SUPPORT_FUNCTIONS),
  action: z.string().min(1),
  moment: z.string().optional(),
  responsible: z.string().nullable().optional(),
  channel: z.string().optional(),
  durationMin: Minutes.optional(),
  activityIds: Ids,
});

export const AdaptationSchema = z.object({
  id: Id,
  /** Besoin fonctionnel générique : jamais de donnée de santé ni d'identité (K08). */
  obstacle: z.string().min(1),
  action: z.string().min(1),
  validation: z.enum(["propose", "valide", "refuse"]),
  impactMin: Minutes.optional(),
  activityIds: Ids,
  objectiveIds: Ids,
  resourceIds: Ids,
  assessmentIds: Ids,
});

export const DistancePlanSchema = z.object({
  variantId: Id,
  technicalAssistance: Tri,
  pedagogicalAssistance: Tri,
  activityInfo: Tri,
  assessmentIds: Ids,
});

export const AfestPlanSchema = z.object({
  variantId: Id,
  workAnalysis: Tri,
  trainerDesignated: Tri,
  situationActivityIds: Ids,
  reflectivePhaseActivityIds: Ids,
  assessmentIds: Ids,
});

export const EntitiesSchema = z.object({
  nodes: z.array(NodeSchema),
  objectives: z.array(ObjectiveSchema),
  grains: z.array(GrainSchema),
  resources: z.array(ResourceSchema),
  variants: z.array(VariantSchema).min(1, "au moins une variante"),
  modules: z.array(ModuleSchema),
  sequences: z.array(SequenceSchema),
  activities: z.array(ActivitySchema),
  assessments: z.array(AssessmentSchema),
  criteria: z.array(CriterionSchema),
  scales: z.array(ScaleSchema),
  sessions: z.array(SessionSchema),
  interventions: z.array(InterventionSchema),
  supportActions: z.array(SupportActionSchema),
  adaptations: z.array(AdaptationSchema),
  distancePlans: z.array(DistancePlanSchema),
  afestPlans: z.array(AfestPlanSchema),
});

export const RelationsSchema = z.object({
  nodeRelations: z.array(NodeRelationSchema),
  assessmentLinks: z.array(AssessmentLinkSchema),
  pathEdges: z.array(PathEdgeSchema),
});

/** Contenu métier du projet (ce qui est signé par la somme de contrôle). */
export const ProjectDataSchema = z.object({ project: ProjectSchema, entities: EntitiesSchema, relations: RelationsSchema });

export const EnvelopeSchema = ProjectDataSchema.extend({
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string(),
  exportedAt: z.string(),
  provenance: z.object({ source: z.string() }).optional(),
  checksum: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

export type Project = z.infer<typeof ProjectSchema>;
export type ProjectData = z.infer<typeof ProjectDataSchema>;
export type Envelope = z.infer<typeof EnvelopeSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type Objective = z.infer<typeof ObjectiveSchema>;
export type Variant = z.infer<typeof VariantSchema>;
