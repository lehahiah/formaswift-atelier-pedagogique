/**
 * Taxonomie de Bloom révisée (Anderson et Krathwohl, 2001) : six marches et leurs verbes d'action, et les règles qui s'en servent
 * (verbe reconnu, marche d'un objectif). Les textes d'aide (définitions, exemples, SMART) sont dans `bloomGuide.ts`, chargé
 * seulement par la fenêtre de choix du verbe, pour garder le noyau de données léger.
 * Contenu rédigé par FormaSwift, PROVISOIRE (voir references/SOURCES.md). Aucun texte tiers n'est recopié.
 * Domaine pur : aucune dépendance à Next ni à React.
 */
import { NON_OBSERVABLE_VERBS } from "./objectives";

export interface BloomStep { level: 1 | 2 | 3 | 4 | 5 | 6; name: string; verbs: readonly string[] }

/** Les six marches, leur nom et leurs verbes d'action (un verbe n'est que dans une marche). */
export const BLOOM_STEPS: readonly BloomStep[] = [
  { level: 1, name: "Se souvenir", verbs: ["citer", "définir", "énumérer", "identifier", "nommer", "rappeler", "reconnaître"] },
  { level: 2, name: "Comprendre", verbs: ["expliquer", "reformuler", "résumer", "classer", "comparer", "illustrer", "décrire"] },
  { level: 3, name: "Appliquer", verbs: ["appliquer", "utiliser", "réaliser", "rédiger", "mettre en œuvre", "calculer", "conduire"] },
  { level: 4, name: "Analyser", verbs: ["analyser", "distinguer", "différencier", "repérer", "relier", "décomposer", "organiser"] },
  { level: 5, name: "Évaluer", verbs: ["évaluer", "juger", "critiquer", "vérifier", "justifier", "prioriser", "argumenter"] },
  { level: 6, name: "Créer", verbs: ["concevoir", "élaborer", "produire", "planifier", "formuler", "proposer", "construire"] },
];

const norm = (s: string) => s.trim().toLowerCase();
const ALL = BLOOM_STEPS.flatMap((l) => l.verbs.map((verb) => ({ verb, level: l.level })));

/** Verbe de la liste (ou null). Comparaison sans casse. */
export function findVerb(verb: string): { verb: string; level: BloomStep["level"] } | null {
  const w = norm(verb);
  return ALL.find((v) => v.verb === w) ?? null;
}

/** Un verbe est observable s'il n'est pas dans la liste des verbes qu'on ne peut pas constater (comprendre, connaître, savoir…). */
export function isObservableVerb(verb: string): boolean {
  const w = norm(verb);
  return w !== "" && !NON_OBSERVABLE_VERBS.some((v) => w === v || w.startsWith(`${v} `));
}

/** Premier mot (ou premiers mots, pour « mettre en œuvre ») d'un intitulé d'objectif, séparé du complément. */
export function splitObjective(label: string): { verb: string; rest: string } {
  const t = label.trim();
  const low = t.toLowerCase();
  const known = [...ALL].sort((a, b) => b.verb.length - a.verb.length).find((v) => low === v.verb || low.startsWith(`${v.verb} `));
  if (known) return { verb: known.verb, rest: t.slice(known.verb.length).trim() };
  const i = t.indexOf(" ");
  return i === -1 ? { verb: t.toLowerCase(), rest: "" } : { verb: t.slice(0, i).toLowerCase(), rest: t.slice(i + 1).trim() };
}

/** Marche de Bloom d'un objectif d'après son verbe d'ouverture, ou null si le verbe n'est pas dans la liste. */
export function bloomLevelOf(label: string): BloomStep | null {
  const v = findVerb(splitObjective(label).verb);
  return v ? BLOOM_STEPS[v.level - 1]! : null;
}

/** Intitulé d'objectif : verbe à l'infinitif avec une majuscule, puis le complément. */
export function composeObjective(verb: string, complement: string): string {
  const v = verb.trim();
  const c = complement.trim();
  const head = v.charAt(0).toUpperCase() + v.slice(1);
  return c ? `${head} ${c}` : head;
}
