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
export { extractReferentiel, importReferentiel, keepAll, MAX_REFERENTIEL_CHARS, type Extraction, type Selection, type Kept, type RefComp, type RefObjective, type RefCriterion, type ImportCounts } from "./referentiel";
export { layoutPdfText, type PdfItem, type PdfPage, type LayoutStats } from "./pdftext";
export { clipRects, type CellRect, type OpIds, type PdfOps } from "./pdfcells";
export { updateObjectiveDetails, objectiveLevel, smartObservations, smartSummary, successToCriterion, SMART_KEYS, type SmartKey, type ObjectiveDetailsPatch } from "./objectiveDetails";
