# Schéma « atelier-0.2 » (G2-01)

Source de vérité exécutable : `spikes/data-model/src/schema.ts` (Zod) et `schema-mini.ts` (`zod/mini`, même contenu, équivalence testée). Ce document n'en est qu'un résumé. **Spike : le schéma de production sera réécrit en G2-03 à partir de ces enseignements.**

## Périmètre : partagé ou propre à une variante

| Partagé par toutes les variantes | Propre à une variante (porte `variantId`) |
|---|---|
| Project, CompetencyNode, NodeRelation, Objective, Grain, Resource | Module, Sequence, Activity (via sa séquence), Assessment, Criterion (via son évaluation), AssessmentLink, PathEdge, Session, Intervention, SupportAction, DistancePlan, AfestPlan |
| Adaptation (niveau projet, cibles explicites) | |

## Entités

| Entité | Champs essentiels | Remarques |
|---|---|---|
| Variant | id, name, hypotheses?, status? | au moins une par projet |
| Module | id, variantId, title | facultatif ; `Sequence.moduleId` doit être de la même variante |
| Sequence | id, variantId, moduleId?, title, grainIds[] | |
| Activity | id, sequenceId, title, durationMin (null = inconnue), objectiveIds[], resourceIds[], location?, synchronization?, situation? | lieu, synchronisation et situation sont **indépendants** ; absent = inconnu ; l'AFEST est une `situation`, jamais un lieu |
| Assessment | id, variantId, activityIds[], durationMin? | `activityIds` vide : évaluation autonome (sa durée compte) ; sinon intégrée (durée jamais recomptée) |
| AssessmentLink | assessmentId, objectiveId, criterionIds[] | **entité explicite** : une évaluation peut juger plusieurs objectifs avec des critères différents |
| Criterion | id, assessmentId, label, indicator?, expectedLevel?, scaleId? | |
| Scale | id, levels[≥2], decisionRule? | |
| PathEdge | id, variantId, sourceActivityId, targetActivityId, condition?, group? | graphe orienté acyclique ; sans arête, parcours unique dans l'ordre |
| Session | id, variantId, startsAt?, endsAt?, capacity?, breaksMin?, activityIds[] | aucune date inventée |
| Intervention | id, variantId, role, category, durationMin, unit (groupe, apprenant, forfait), headcount | charge intervenant |
| SupportAction | id, variantId, fn (8 fonctions), action, responsible?, activityIds[] | |
| Adaptation | id, obstacle, action, validation, activityIds[], objectiveIds[], resourceIds[], assessmentIds[] | besoin fonctionnel générique, jamais de donnée de santé |
| DistancePlan | variantId, technicalAssistance, pedagogicalAssistance, activityInfo, assessmentIds[] | un seul par variante ; valeurs oui, non ou inconnu |
| AfestPlan | variantId, workAnalysis, trainerDesignated, situationActivityIds[], reflectivePhaseActivityIds[], assessmentIds[] | un seul par variante |

## Règles de calcul implémentées

| Règle | Fonction | Test |
|---|---|---|
| Durée sur les occurrences, par chemin ; alternatives non cumulées ; inconnue = partiel | `computeDuration`, `computePaths` | T04, T07 |
| Couverture par variante, par objectif compté une fois | `computeCoverage` | T09 |
| Ressources dédupliquées | `computeResources` | T05 |
| Répartition par lieu, synchronisation, situation, partition P/S/A ; inconnus séparés | `computeModality` | T02 |
| Charge intervenant : seules les tâches par apprenant sont multipliées | `computeLoad` | T02 |
| Duplication de variante avec remappage de tous les identifiants internes | `duplicateVariant` | T09 |

## Contrôles implémentés

**Erreurs (bloquantes pour l'import)** : structure, identifiants en double, références orphelines, **liens entre variantes**, critère d'une autre évaluation, lien évaluation-objectif en double, plan FOAD ou AFEST en double, cycle ou auto-boucle (décomposition, dépendance, parcours).

**Conseils (non bloquants, par variante)** : C01, C02, C03, durée inconnue ou nulle, OM01 (durée cible dépassée par le parcours le plus long), OM04 (AFEST : phase réflexive distincte, analyse, formateur désigné, évaluation), OM08 (alternative sans critère d'accès), A06 (FOAD sans assistance technique et pédagogique), A10 (accompagnement sans responsable), activité isolée alors que des parcours existent.

## Non couvert (explicite)

- **Entités** : CatalogEntry, PersonalTemplate (lot D), StoryboardUnit, ExportProfile (lot C), DesignException, Accommodation (spécification d'évaluation).
- **Statuts R01** (manquant, non applicable, prévu, validé) : seuls « inconnu » (`null`) et « absent » sont distingués.
- **Règles d'assistance** non implémentées : OM02 (prérequis après activité dépendante), OM05, OM06, OM07, OM09, OM10, OM11, OM12 ; C04 à C10 ; A01 à A05, A07, A08.
- **Parcours** : pas de boucle de remédiation ni d'activités simultanées (hors périmètre V1) ; énumération limitée à 1000 chemins.
- **Charge** : pas de contrôle de chevauchement de sessions (OM07), pas de calcul calendaire.
- Les exports (Word, PDF) affichent les alternatives ; ils n'affichent pas encore la répartition par modalité, la charge ni le plan d'accompagnement (lot C).
