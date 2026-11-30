/** Version du schéma : module sans dépendance, pour ne pas embarquer Zod en important une simple constante. */
export const SCHEMA_VERSION = "atelier-0.2" as const;
/** Versions que `migrate` sait convertir vers la version courante. */
export const MIGRATABLE_VERSIONS = ["atelier-0.1", "fixture-0.1"] as const;
