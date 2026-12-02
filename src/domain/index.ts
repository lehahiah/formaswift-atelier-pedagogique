export * from "./schema.ts";
export * from "./issues.ts";
export * from "./validate.ts";
export * from "./compute.ts";
export * from "./migrate.ts";
export * from "./envelope.ts";
export * from "./snapshot.ts";
export * from "./variants.ts";
export * from "./project.ts";
export * from "./objectives.ts";

export { BLOOM_LEVELS, SMART_HINTS, bloomLevelOf, composeObjective, findVerb, isObservableVerb, splitObjective, type BloomLevel, type BloomVerb } from "./bloom";

export { programmeMentions, syllabusMentions, scenarioFacts, countOk, allMentionsPresent, CERT_FIELDS, type Mention, type MentionState, type Organization, type FieldRef } from "./mentions";

export { ACTIVITY_FORMAT_LABELS, ACTIVITY_FORMAT_PLURALS, orderedScenario, addSequence, renameSequence, deleteSequence, addActivity, updateActivity, setActivityObjective, moveActivity, deleteActivity, addAssessment, setAssessmentActivity, setAssessmentObjective, addCriterion, renameCriterion, removeCriterion, deleteAssessment, type ActivityPatch } from "./scenario";

export { programmeBlocks, establishedBy, establishedByText, blocksGaps, inlineText, COPYRIGHT, type Block, type Inline, type DocKind } from "./programme";
export { dossierBlocks, documentBlocks, isDossier, DOSSIER_LABEL, type AnyDocKind } from "./dossier";
export { updateObjectiveDetails, objectiveLevel, smartObservations, smartSummary, successToCriterion, SMART_KEYS, type SmartKey, type ObjectiveDetailsPatch } from "./objectiveDetails";
// Import d'un référentiel et lecture des PDF : hors du noyau de données (utilisés seulement par l'écran d'import, chargés avec lui).
// Les importer directement : « domain/referentiel », « domain/pdftext », « domain/pdfcells ».
export { createVersion, projectVersion, mergeVersion, versionDiff, versionDurations, setVersionNeeds, renameVersion, setVersionJustification, setVersionObjectiveLevel, deleteVersion, adaptationInfo, referenceId, isReference, type VersionDiff, type AdaptationInfo, type DiffKind } from "./versions";
