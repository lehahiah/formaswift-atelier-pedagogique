/** Énumérations du schéma, sans dépendance (partagées par la variante complète et la variante `zod/mini`). */
export const LOCATIONS = ["presentiel", "distance"] as const;
export const SYNCHRONIZATIONS = ["synchrone", "asynchrone"] as const;
/** L'AFEST qualifie une situation d'apprentissage, jamais un lieu (spécification d'organisation). */
export const SITUATIONS = ["standard", "travail", "afest"] as const;
export const INTERVENTION_CATEGORIES = ["preparation", "animation", "correction", "suivi"] as const;
export const INTERVENTION_UNITS = ["groupe", "apprenant", "forfait"] as const;
export const SUPPORT_FUNCTIONS = ["accueil", "organisation", "pedagogique", "technique", "motivationnelle", "socio-affective", "metacognitive", "evaluation"] as const;
