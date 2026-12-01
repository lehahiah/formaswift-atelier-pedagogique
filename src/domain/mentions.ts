/**
 * Mentions du programme de formation et du syllabus (G2-22) : quelles informations sont présentes, lesquelles manquent, avec leur source.
 * Sources lues (voir docs/specifications/MENTIONS_PROGRAMME_SYLLABUS.md) : guide de lecture du référentiel national qualité V10 (RNQ, indicateurs),
 * Code du travail L6353-3, L6353-4, L6353-8. L'atelier SIGNALE ce qui manque ; il ne dit jamais « conforme » : la conformité est appréciée par l'auditeur.
 * Domaine pur : aucune dépendance à Next ni à React.
 */
import type { Offer, ProjectData } from "./schema.ts";
import { computeDuration, computeModality } from "./compute.ts";

/** Informations de l'organisme, communes à tous ses projets (saisies une seule fois). */
/** Fiche de l'organisme, saisie une fois : `name` et `author` disent qui établit les documents (pour ne pas les confondre avec un document FormaSwift). */
export interface Organization { name?: string; author?: string; contact?: string; handicap?: string; rules?: string }
export type MentionState = "ok" | "partial" | "missing";
/** `offer.xxx` ou `org.xxx` : le champ à renseigner ; null si la mention vient des données du projet. */
export type FieldRef = `offer.${keyof Offer & string}` | `org.${keyof Organization & string}` | "offer.certification";
export interface Mention { n: number; label: string; source: string; state: MentionState; field: FieldRef | null; detail?: string }

const has = (v: unknown): boolean => typeof v === "string" ? v.trim() !== "" : v === true;
const st = (ok: boolean, partial = false): MentionState => (ok ? "ok" : partial ? "partial" : "missing");
export const CERT_FIELDS = ["label", "code", "certifier", "level", "registeredOn", "nextSteps"] as const;

/** Données de déroulé suffisantes dans le projet pour établir la durée, les modalités, les méthodes, l'évaluation et le contenu. */
export function scenarioFacts(d: ProjectData) {
  const acts = d.entities.activities;
  const dur = acts.length > 0 ? computeDuration(d) : null;
  const mod = acts.length > 0 ? computeModality(d) : null;
  const known = (r: Record<string, number>) => (r["inconnu"] ?? 0) === 0;
  return {
    durationKnown: Boolean(dur && dur.complete),
    modalityKnown: Boolean(mod && known(mod.location) && (mod.location.distance === 0 || known(mod.synchronization))),
    hasActivities: acts.length > 0,
    /** Formats (théorique, groupe, individuel, mise en situation) : tous renseignés, ou au moins un. */
    formatsAll: acts.length > 0 && acts.every((a) => Boolean(a.format)),
    formatsSome: acts.some((a) => Boolean(a.format)),
    hasEvaluation: d.entities.assessments.length > 0 && d.entities.criteria.length > 0,
    hasContent: d.entities.sequences.length > 0 || d.entities.nodes.length > 1,
    hasObjectives: d.entities.objectives.length > 0,
  };
}

/** Les 19 mentions du programme de formation (information du public, indicateur 1, et articles L6353-4 et L6353-8). */
export function programmeMentions(d: ProjectData, org: Organization = {}): Mention[] {
  const o: Offer = d.project.offer ?? {};
  const f = scenarioFacts(d);
  const rec = o.recognition;
  const certNeeded = rec === "rncp" || rec === "rs";
  const certDone = CERT_FIELDS.every((k) => has(o.certification?.[k]));
  const evalOk = f.hasEvaluation || has(o.evaluationText);
  return [
    { n: 1, label: "Prérequis (ou absence indiquée)", source: "RNQ I1, I8 ; CT L6353-4", state: st(has(o.prerequisites) || o.noPrerequisites === true), field: "offer.prerequisites" },
    { n: 2, label: "Objectifs", source: "RNQ I1, I5 ; CT L6353-8", state: st(f.hasObjectives), field: null, detail: "Rédigez les objectifs dans l'espace Objectifs." },
    { n: 3, label: "Type de reconnaissance de la formation délivrée", source: "RNQ I1", state: rec ? (certNeeded && !certDone ? "partial" : "ok") : "missing", field: certNeeded ? "offer.certification" : "offer.recognition" },
    { n: 4, label: "Durée", source: "RNQ I1 ; CT L6353-4", state: st(f.durationKnown || has(o.durationText)), field: "offer.durationText" },
    { n: 5, label: "Modalités pédagogiques", source: "RNQ I1, I6 ; CT L6353-4", state: st(f.modalityKnown || has(o.modalitiesText)), field: "offer.modalitiesText" },
    { n: 6, label: "Modalités de financement", source: "RNQ I1", state: st(has(o.financing)), field: "offer.financing" },
    { n: 7, label: "Délais d'accès", source: "RNQ I1", state: st(has(o.accessDelay)), field: "offer.accessDelay" },
    { n: 8, label: "Tarif", source: "RNQ I1 ; CT L6353-8", state: st(has(o.price)), field: "offer.price" },
    { n: 9, label: "Contacts", source: "RNQ I1 ; CT L6353-8", state: st(has(org.contact)), field: "org.contact" },
    { n: 10, label: "Méthodes mobilisées", source: "RNQ I1", state: st(f.formatsAll || has(o.methodsText), f.formatsSome), field: "offer.methodsText", detail: "Précisez le format de chaque activité dans l'espace Activités." },
    { n: 11, label: "Modalités d'évaluation et sanction éventuelle", source: "RNQ I1, I11 ; CT L6353-4, L6353-8", state: has(o.sanction) && evalOk ? "ok" : evalOk || has(o.sanction) ? "partial" : "missing", field: has(o.sanction) ? "offer.evaluationText" : "offer.sanction" },
    { n: 12, label: "Accessibilité (personnes en situation de handicap)", source: "RNQ I1, I26", state: st(has(org.handicap)), field: "org.handicap" },
    { n: 13, label: "Contenu de la formation", source: "CT L6353-8", state: st(f.hasContent), field: null, detail: "Décrivez la carte des compétences ou le déroulé." },
    { n: 14, label: "Formateurs, diplômes, titres ou références", source: "CT L6353-8, L6353-4", state: st(has(o.trainers)), field: "offer.trainers" },
    { n: 15, label: "Horaires", source: "CT L6353-8", state: st(has(o.schedule)), field: "offer.schedule" },
    { n: 16, label: "Effectifs", source: "CT L6353-4", state: st(has(o.groupSize)), field: "offer.groupSize" },
    { n: 17, label: "Règlement intérieur", source: "CT L6353-8", state: st(has(org.rules)), field: "org.rules" },
    { n: 18, label: "Indicateurs de résultats et méthode de calcul", source: "RNQ I2", state: st(has(o.results)), field: "offer.results" },
    { n: 19, label: "Date de mise à jour", source: "RNQ I1 (« à jour »)", state: st(has(o.updatedOn)), field: "offer.updatedOn" },
  ];
}

/** Éléments du syllabus (choix de conception ; pour les CFA, RNQ I9 : plan développé, prérequis, déroulement et organisation pratique, évaluation). */
export function syllabusMentions(d: ProjectData, org: Organization = {}): Mention[] {
  const o: Offer = d.project.offer ?? {};
  const f = scenarioFacts(d);
  const prog = programmeMentions(d, org);
  const g = (n: number) => prog.find((m) => m.n === n)!;
  const refs = has(o.refPedagogical) && has(o.refAdministrative);
  return [
    { n: 1, label: "Intitulé, public et prérequis", source: "RNQ I9 (CFA)", state: g(1).state === "ok" ? "ok" : "partial", field: "offer.prerequisites" },
    { n: 2, label: "Objectifs avec leur marche de Bloom", source: "RNQ I5", state: st(f.hasObjectives), field: null },
    { n: 3, label: "Plan développé (séquences, activités, durées)", source: "RNQ I9 (CFA)", state: st(f.hasActivities, f.hasContent), field: null, detail: "Le plan se construit avec les activités (lot à venir) ; à défaut, la carte des compétences est reprise." },
    { n: 4, label: "Méthodes pédagogiques, présentiel ou distanciel", source: "RNQ I6, I9", state: st(f.modalityKnown || has(o.modalitiesText)), field: "offer.modalitiesText" },
    { n: 5, label: "Organisation pratique (durée, horaires, effectif)", source: "RNQ I9 (CFA)", state: st((f.durationKnown || has(o.durationText)) && has(o.schedule) && has(o.groupSize), has(o.schedule) || has(o.groupSize)), field: has(o.schedule) ? "offer.groupSize" : "offer.schedule" },
    { n: 6, label: "Évaluation par objectif, avec critères", source: "RNQ I11", state: st(f.hasEvaluation || has(o.evaluationText)), field: "offer.evaluationText" },
    { n: 7, label: "Référents pédagogique et administratif", source: "RNQ I9", state: st(refs, has(o.refPedagogical) || has(o.refAdministrative)), field: has(o.refPedagogical) ? "offer.refAdministrative" : "offer.refPedagogical" },
    { n: 8, label: "Date de mise à jour", source: "RNQ I1 (« à jour »)", state: g(19).state, field: "offer.updatedOn" },
  ];
}

export const countOk = (m: Mention[]): number => m.filter((x) => x.state === "ok").length;
/** Prêt à relire : toutes les mentions de la liste sont renseignées. Ce n'est jamais une affirmation de conformité. */
export const allMentionsPresent = (m: Mention[]): boolean => m.length > 0 && countOk(m) === m.length;
