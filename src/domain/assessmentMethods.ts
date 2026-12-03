/**
 * Modalités d'évaluation (G2-34) : des propositions selon le niveau visé des objectifs évalués (taxonomie de Bloom révisée),
 * un conseil quand la modalité retenue reste en dessous de ce niveau, et le texte proposé pour la mention « Modalités d'évaluation »
 * du programme. Correspondance rédigée par FormaSwift (repères indicatifs, non normatifs). Domaine pur.
 */
import type { ProjectData } from "./schema.ts";
import { objectiveLevel } from "./objectiveDetails.ts";
import { orderedScenario } from "./scenario.ts";

export type Level = 1 | 2 | 3 | 4 | 5 | 6;
export interface LevelMethods { level: Level; name: string; shows: string; methods: string[] }

/** Repères : ce que la personne montre à chaque niveau, et les modalités qui le font voir. */
export const METHODS_BY_LEVEL: readonly LevelMethods[] = [
  { level: 1, name: "Se souvenir", shows: "Elle retrouve une information apprise.", methods: ["Questions à réponses courtes", "QCM", "Vrai ou faux", "Quiz oral"] },
  { level: 2, name: "Comprendre", shows: "Elle explique avec ses mots.", methods: ["Explication orale", "Reformulation écrite", "Questions ouvertes courtes", "Classement commenté"] },
  { level: 3, name: "Appliquer", shows: "Elle fait, dans une situation connue.", methods: ["Mise en situation observée", "Exercice pratique", "Observation en situation de travail", "Démonstration commentée"] },
  { level: 4, name: "Analyser", shows: "Elle décompose une situation et en tire des causes.", methods: ["Étude de cas", "Diagnostic d'une situation", "Analyse de documents", "Questions à développement"] },
  { level: 5, name: "Évaluer", shows: "Elle juge et justifie un choix.", methods: ["Soutenance argumentée", "Critique d'une production", "Auto-évaluation justifiée", "Entretien avec un jury"] },
  { level: 6, name: "Créer", shows: "Elle produit quelque chose de nouveau.", methods: ["Production à réaliser", "Réalisation d'un projet", "Portfolio", "Simulation d'une situation complexe"] },
];
/** Une phrase par niveau, pour guider le choix sous l'évaluation. */
const WHY: Record<Level, string> = {
  1: "la personne doit retrouver une information : on vérifie qu'elle la connaît.",
  2: "la personne doit expliquer : on lui fait dire avec ses mots.",
  3: "la personne doit faire : on observe ce qu'elle fait.",
  4: "la personne doit analyser une situation : on lui en donne une à décortiquer.",
  5: "la personne doit juger et justifier : on lui fait défendre un choix.",
  6: "la personne doit produire : on évalue ce qu'elle réalise.",
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "'").trim();

/** Niveau d'une modalité, d'après la correspondance ou ses mots (« jeu de rôle » : 3) ; null si inconnu. */
const WORDS: [RegExp, Level][] = [
  [/\bqcm\b|\bquiz\b|vrai ou faux|questions? a reponses? courtes|questionnaire|test de connaissances/, 1],
  [/explication|reformulation|questions? ouvertes? courtes|classement|carte mentale|resume/, 2],
  [/mise en situation|jeu de role|jeux de role|exercice|observation|demonstration|cas pratique|travaux pratiques|geste/, 3],
  [/etude de cas|diagnostic|analyse|questions? a developpement|dissertation/, 4],
  [/soutenance|argument|critique|auto-?evaluation|jury|entretien d'explicitation|grand oral/, 5],
  [/projet|portfolio|production|realisation|simulation|conception|creation|chef-d'oeuvre/, 6],
];
export function methodLevel(method: string): Level | null {
  const f = fold(method);
  for (const l of METHODS_BY_LEVEL) if (l.methods.some((m) => fold(m) === f)) return l.level;
  let best: Level | null = null;
  for (const [re, lv] of WORDS) if (re.test(f) && (best === null || lv > best)) best = lv;
  return best;
}

/** Niveaux visés (choisi par le concepteur, sinon celui du verbe) des objectifs évalués par une évaluation (dans l'ordre des objectifs, sans doublon). */
export function assessmentLevels(d: ProjectData, assessmentId: string): { objectiveId: string; label: string; level: Level | null }[] {
  const ids = new Set(d.relations.assessmentLinks.filter((l) => l.assessmentId === assessmentId).map((l) => l.objectiveId));
  return d.entities.objectives.filter((o) => ids.has(o.id)).map((o) => ({ objectiveId: o.id, label: o.label, level: (objectiveLevel(o)?.level ?? null) as Level | null }));
}

export interface MethodSuggestion { level: Level; name: string; why: string; methods: string[]; lower?: { level: Level; name: string; methods: string[] } }
/** Propositions : celles du niveau le plus élevé visé ; si les objectifs ont des niveaux différents, celles du plus bas en second. */
export function suggestMethods(levels: (Level | null)[]): MethodSuggestion | null {
  const known = levels.filter((l): l is Level => l !== null);
  if (!known.length) return null;
  const hi = Math.max(...known) as Level, lo = Math.min(...known) as Level;
  const H = METHODS_BY_LEVEL[hi - 1]!, L = METHODS_BY_LEVEL[lo - 1]!;
  return { level: hi, name: H.name, why: WHY[hi], methods: H.methods, ...(lo !== hi ? { lower: { level: lo, name: L.name, methods: L.methods } } : {}) };
}

export interface MethodAdvice { objectiveLabel: string; objectiveLevel: Level; methodsLevel: Level; methods: string[]; proposal: string }
/**
 * Écart (jamais bloquant) : toutes les modalités reconnues restent au moins deux marches sous le niveau visé le plus élevé
 * (un QCM pour un objectif « Appliquer » ou au-delà). Rien si une modalité est inconnue de l'atelier. Signalé dans les Contrôles,
 * même quand le concepteur a gardé sa modalité.
 */
export function methodGap(d: ProjectData, assessmentId: string): MethodAdvice | null {
  const a = d.entities.assessments.find((x) => x.id === assessmentId);
  if (!a || !a.methods?.length) return null;
  const lv = a.methods.map(methodLevel);
  if (lv.some((l) => l === null)) return null;
  const top = assessmentLevels(d, assessmentId).filter((o) => o.level !== null).sort((x, y) => y.level! - x.level!)[0];
  if (!top) return null;
  const m = Math.max(...(lv as Level[])) as Level;
  if (top.level! - m < 2) return null;
  return { objectiveLabel: top.label, objectiveLevel: top.level!, methodsLevel: m, methods: a.methods, proposal: METHODS_BY_LEVEL[top.level! - 1]!.methods[0]! };
}
/** Conseil sous l'évaluation : l'écart, tant que le concepteur n'a pas choisi de garder sa modalité. */
export function methodAdvice(d: ProjectData, assessmentId: string): MethodAdvice | null {
  return d.entities.assessments.find((x) => x.id === assessmentId)?.methodsKept ? null : methodGap(d, assessmentId);
}

/** Modifie les modalités d'une évaluation (liste sans doublon) ; changer de modalités relance le conseil. */
export function setAssessmentMethods(d: ProjectData, id: string, methods: string[], opts: { kept?: boolean } = {}): { ok: true; data: ProjectData } | { ok: false; reason: string } {
  const next = structuredClone(d);
  const a = next.entities.assessments.find((x) => x.id === id);
  if (!a) return { ok: false, reason: `Évaluation « ${id} » introuvable.` };
  const seen = new Set<string>();
  const list = methods.map((m) => m.replace(/\s+/g, " ").trim()).filter((m) => m && !seen.has(fold(m)) && seen.add(fold(m)));
  if (list.length) a.methods = list; else delete a.methods;
  if (opts.kept) a.methodsKept = true; else delete a.methodsKept;
  return { ok: true, data: next };
}

/**
 * Texte proposé pour la mention « Modalités d'évaluation » du programme, d'après les évaluations du déroulé qui ont une modalité,
 * dans l'ordre du déroulé : « Évaluation des acquis : quiz oral (Séquence 1), mise en situation observée (Séquence 3). » ; null s'il n'y en a pas.
 * Rien n'est ajouté que le déroulé ne dise.
 */
export function evaluationSummary(d: ProjectData): string | null {
  const order = new Map<string, { i: number; seq: string }>();
  let i = 0;
  for (const s of orderedScenario(d)) for (const a of s.activities) order.set(a.id, { i: i++, seq: s.sequence.title });
  const rows = d.entities.assessments.filter((a) => a.methods?.length).map((a) => {
    const at = a.activityIds.map((id) => order.get(id)).find(Boolean);
    // minuscule en tête d'un mot ordinaire seulement (« QCM » reste en capitales)
    const m = a.methods!.map((x) => (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x));
    const text = m.length > 1 ? `${m.slice(0, -1).join(", ")} et ${m.at(-1)}` : m[0]!;
    return { at: at?.i ?? Number.MAX_SAFE_INTEGER, text: at ? `${text} (${at.seq})` : text };
  }).sort((x, y) => x.at - y.at);
  if (!rows.length) return null;
  return `Évaluation des acquis : ${rows.map((r) => r.text).join(", ")}.`;
}
