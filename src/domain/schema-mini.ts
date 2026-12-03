/**
 * Schéma « atelier-0.2 » écrit avec `zod/mini` : **c'est la définition utilisée en production** (via `schema.ts`, DEC-G1-008).
 * Même contenu que `schema-full.ts` (référence, `zod` complet) ; le test `schema-mini.test.ts` vérifie que les deux acceptent
 * et refusent les mêmes entrées.
 */
import * as z from "zod/mini";
import fr from "zod/v4/locales/fr.js";
import { SCHEMA_VERSION } from "./version.ts";
import { ACTIVITY_FORMATS, INTERVENTION_CATEGORIES, INTERVENTION_UNITS, LOCATIONS, SITUATIONS, SUPPORT_FUNCTIONS, SYNCHRONIZATIONS } from "./constants.ts";

// Messages d'erreur en français (la langue par défaut de zod/mini est un message générique). Seule la langue française est chargée (6 Ko gzip).
z.config(fr());

const Id = z.string().check(z.minLength(1, "identifiant vide"));
const Ids = z.array(Id);
const Minutes = z.nullable(z.int().check(z.minimum(0)));
const Str1 = z.string().check(z.minLength(1));
const Tri = z.nullable(z.boolean());
const opt = z.optional;

/** Fiche de l'offre (programme et syllabus, G2-22) : champs facultatifs et additifs, un fichier sans ce bloc reste valide. Textes libres : aucune règle métier n'est imposée ici. */
export const RECOGNITIONS = ["none", "attestation", "rncp", "rs"] as const;
const CertificationSchema = z.object({
  label: opt(z.string()), code: opt(z.string()), certifier: opt(z.string()), level: opt(z.string()), registeredOn: opt(z.string()), nextSteps: opt(z.string()),
});
export const OfferSchemaMini = z.object({
  prerequisites: opt(z.string()), noPrerequisites: opt(z.boolean()),
  recognition: opt(z.enum(RECOGNITIONS)), certification: opt(CertificationSchema),
  financing: opt(z.string()), price: opt(z.string()), accessDelay: opt(z.string()), sanction: opt(z.string()),
  trainers: opt(z.string()), schedule: opt(z.string()), groupSize: opt(z.string()), results: opt(z.string()), updatedOn: opt(z.string()),
  refPedagogical: opt(z.string()), refAdministrative: opt(z.string()),
  /** À défaut de déroulé détaillé dans le projet : textes saisis à la main, utilisés seulement si les données du projet ne suffisent pas. */
  durationText: opt(z.string()), modalitiesText: opt(z.string()), methodsText: opt(z.string()), evaluationText: opt(z.string()),
});
export const ProjectSchemaMini = z.object({ id: Id, title: Str1, need: opt(z.string()), audience: opt(z.string()), durationTargetMin: opt(Minutes), internalNote: opt(z.string()), offer: opt(OfferSchemaMini) });
const NodeSchema = z.object({ id: Id, label: Str1, type: opt(z.enum(["competence", "composante", "savoir", "savoir-faire", "comportement", "objectif", "prerequis"])) });
const NodeRelationSchema = z.object({ sourceId: Id, targetId: Id, type: z.enum(["decompose", "requires", "contributes"]), justification: opt(z.string()) });
/** Précisions d'un objectif (G2-25), toutes facultatives : conditions de réalisation, critère de réussite, niveau de Bloom choisi, vérification SMART cochée par le concepteur. */
const SmartSchema = z.object({ specific: opt(z.boolean()), measurable: opt(z.boolean()), achievable: opt(z.boolean()), relevant: opt(z.boolean()), timebound: opt(z.boolean()) });
const ObjectiveSchema = z.object({ id: Id, label: Str1, nodeIds: Ids, conditions: opt(z.string()), successCriterion: opt(z.string()), bloomLevel: opt(z.int().check(z.minimum(1), z.maximum(6))), smart: opt(SmartSchema) });
const GrainSchema = z.object({ id: Id, title: opt(z.string()), indicativeDurationMin: opt(Minutes), objectiveIds: Ids });
const ResourceSchema = z.object({ id: Id, title: Str1 });
/**
 * Variante du déroulé. La première est la référence ; les suivantes sont des versions adaptées à un groupe (G2-31) :
 * `needs` résume l'analyse des besoins, `origin` relie chaque copie (séquence, activité, évaluation, critère) à son original de la référence,
 * `justifications` explique chaque écart (clé d'écart → texte), `objectiveLevels` fixe le niveau de Bloom visé pour ce groupe (objectif → 1 à 6).
 */
const VariantSchema = z.object({ id: Id, name: Str1, hypotheses: opt(z.string()), status: opt(z.enum(["brouillon", "retenue", "abandonnee"])),
  needs: opt(z.string()), origin: opt(z.record(z.string(), z.string())), justifications: opt(z.record(z.string(), z.string())), objectiveLevels: opt(z.record(z.string(), z.int().check(z.minimum(1), z.maximum(6)))) });
const ModuleSchema = z.object({ id: Id, variantId: Id, title: Str1 });
const SequenceSchema = z.object({ id: Id, variantId: Id, moduleId: opt(z.nullable(Id)), title: Str1, grainIds: Ids });
const ActivitySchema = z.object({
  id: Id, sequenceId: Id, title: Str1, durationMin: Minutes, objectiveIds: Ids, resourceIds: Ids,
  format: opt(z.nullable(z.enum(ACTIVITY_FORMATS))), location: opt(z.nullable(z.enum(LOCATIONS))), synchronization: opt(z.nullable(z.enum(SYNCHRONIZATIONS))), situation: opt(z.nullable(z.enum(SITUATIONS))),
});
// G2-34 : modalités d'évaluation (« Mise en situation observée », « QCM »…) et choix de garder une modalité malgré le conseil de niveau
const AssessmentSchema = z.object({ id: Id, variantId: Id, activityIds: Ids, durationMin: opt(Minutes), methods: opt(z.array(Str1)), methodsKept: opt(z.boolean()) });
const ScaleSchema = z.object({ id: Id, levels: z.array(Str1).check(z.minLength(2)), decisionRule: opt(z.string()) });
const CriterionSchema = z.object({ id: Id, assessmentId: Id, label: Str1, indicator: opt(z.string()), expectedLevel: opt(z.string()), scaleId: opt(z.nullable(Id)) });
const AssessmentLinkSchema = z.object({ assessmentId: Id, objectiveId: Id, criterionIds: Ids });
const PathEdgeSchema = z.object({ id: Id, variantId: Id, sourceActivityId: Id, targetActivityId: Id, condition: opt(z.string()), group: opt(z.string()) });
const SessionSchema = z.object({ id: Id, variantId: Id, startsAt: opt(z.nullable(z.string())), endsAt: opt(z.nullable(z.string())), capacity: opt(z.nullable(z.int().check(z.minimum(1)))), breaksMin: opt(Minutes), activityIds: Ids });
const InterventionSchema = z.object({
  id: Id, variantId: Id, role: Str1, category: z.enum(INTERVENTION_CATEGORIES), durationMin: z.int().check(z.minimum(0)), unit: z.enum(INTERVENTION_UNITS),
  headcount: z.int().check(z.minimum(1)), activityId: opt(z.nullable(Id)), sessionId: opt(z.nullable(Id)),
});
const SupportActionSchema = z.object({
  id: Id, variantId: Id, fn: z.enum(SUPPORT_FUNCTIONS), action: Str1, moment: opt(z.string()), responsible: opt(z.nullable(z.string())),
  channel: opt(z.string()), durationMin: opt(Minutes), activityIds: Ids,
});
const AdaptationSchema = z.object({
  id: Id, obstacle: Str1, action: Str1, validation: z.enum(["propose", "valide", "refuse"]), impactMin: opt(Minutes),
  activityIds: Ids, objectiveIds: Ids, resourceIds: Ids, assessmentIds: Ids,
});
const DistancePlanSchema = z.object({ variantId: Id, technicalAssistance: Tri, pedagogicalAssistance: Tri, activityInfo: Tri, assessmentIds: Ids });
const AfestPlanSchema = z.object({ variantId: Id, workAnalysis: Tri, trainerDesignated: Tri, situationActivityIds: Ids, reflectivePhaseActivityIds: Ids, assessmentIds: Ids });

export const ProjectDataSchemaMini = z.object({
  project: ProjectSchemaMini,
  entities: z.object({
    nodes: z.array(NodeSchema), objectives: z.array(ObjectiveSchema), grains: z.array(GrainSchema), resources: z.array(ResourceSchema),
    variants: z.array(VariantSchema).check(z.minLength(1, "au moins une variante")), modules: z.array(ModuleSchema), sequences: z.array(SequenceSchema),
    activities: z.array(ActivitySchema), assessments: z.array(AssessmentSchema), criteria: z.array(CriterionSchema), scales: z.array(ScaleSchema),
    sessions: z.array(SessionSchema), interventions: z.array(InterventionSchema), supportActions: z.array(SupportActionSchema),
    adaptations: z.array(AdaptationSchema), distancePlans: z.array(DistancePlanSchema), afestPlans: z.array(AfestPlanSchema),
  }),
  relations: z.object({ nodeRelations: z.array(NodeRelationSchema), assessmentLinks: z.array(AssessmentLinkSchema), pathEdges: z.array(PathEdgeSchema) }),
});

export const EnvelopeSchemaMini = z.extend(ProjectDataSchemaMini, {
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string(),
  exportedAt: z.string(),
  provenance: opt(z.object({ source: z.string() })),
  checksum: opt(z.string().check(z.regex(/^[0-9a-f]{64}$/))),
});
