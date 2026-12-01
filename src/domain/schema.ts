/**
 * Schéma de production « atelier-0.2 » : réexporte la définition `zod/mini` (`schema-mini.ts`) sous les noms historiques.
 * Les types sont déduits de cette définition. Ne jamais importer `zod` (complet) ici : voir `tests/bundle.test.ts`.
 */
import type * as z from "zod/mini";
import { EnvelopeSchemaMini, ProjectDataSchemaMini, ProjectSchemaMini } from "./schema-mini.ts";
import { SCHEMA_VERSION } from "./version.ts";
import { ACTIVITY_FORMATS, INTERVENTION_CATEGORIES, INTERVENTION_UNITS, LOCATIONS, SITUATIONS, SUPPORT_FUNCTIONS, SYNCHRONIZATIONS } from "./constants.ts";

export { SCHEMA_VERSION, ACTIVITY_FORMATS, INTERVENTION_CATEGORIES, INTERVENTION_UNITS, LOCATIONS, SITUATIONS, SUPPORT_FUNCTIONS, SYNCHRONIZATIONS };
export const ProjectSchema = ProjectSchemaMini;
export const ProjectDataSchema = ProjectDataSchemaMini;
export const EnvelopeSchema = EnvelopeSchemaMini;

export type Project = z.infer<typeof ProjectSchemaMini>;
export type Offer = NonNullable<Project["offer"]>;
export type ProjectData = z.infer<typeof ProjectDataSchemaMini>;
export type Envelope = z.infer<typeof EnvelopeSchemaMini>;
export type Activity = ProjectData["entities"]["activities"][number];
export type Objective = ProjectData["entities"]["objectives"][number];
export type Variant = ProjectData["entities"]["variants"][number];
