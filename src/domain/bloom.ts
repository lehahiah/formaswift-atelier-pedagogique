/**
 * Taxonomie de Bloom révisée (Anderson et Krathwohl, 2001) : six marches, verbes d'action, aide au choix.
 * Contenu rédigé par FormaSwift, PROVISOIRE : à comparer avec les sources indiquées par la direction (fiche de l'académie de Lyon,
 * page de F. Muller), non lues à ce jour (voir references/SOURCES.md). Aucun texte tiers n'est recopié.
 * Domaine pur : aucune dépendance à Next ni à React.
 */
import { NON_OBSERVABLE_VERBS } from "./objectives";

export interface BloomVerb { verb: string; gloss: string; example: string }
export interface BloomLevel {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  definition: string;
  /** Question à se poser pour savoir si l'objectif est à cette marche. */
  ask: string;
  /** Ce que l'on observe quand l'objectif est atteint. */
  proof: string;
  /** Phrase de l'aide au choix, en langage courant (« à la fin, la personne doit… »). */
  pick: string;
  /** Hésitation fréquente avec la marche voisine. */
  hesitation: string;
  verbs: readonly BloomVerb[];
}

export const BLOOM_LEVELS: readonly BloomLevel[] = [
  {
    level: 1, name: "Se souvenir",
    definition: "Retrouver une information telle qu'elle a été apprise.",
    ask: "Faut-il simplement retrouver ou reconnaître une information ?",
    proof: "La personne cite, nomme ou reconnaît, sans avoir à l'expliquer.",
    pick: "retrouver une information apprise",
    hesitation: "Entre « Se souvenir » et « Comprendre » : si la personne doit dire la chose avec ses propres mots, passez à la marche 2.",
    verbs: [
      { verb: "citer", gloss: "Donner de mémoire un élément précis.", example: "Citer les cinq mentions obligatoires d'un programme de formation." },
      { verb: "définir", gloss: "Énoncer le sens d'un terme tel qu'il est enseigné.", example: "Définir ce qu'est un indicateur de résultat." },
      { verb: "énumérer", gloss: "Donner la liste des éléments, sans les commenter.", example: "Énumérer les étapes d'un entretien annuel." },
      { verb: "identifier", gloss: "Repérer un élément parmi d'autres. Au niveau 1, il est reconnu tel quel.", example: "Identifier les documents à remettre au stagiaire." },
      { verb: "nommer", gloss: "Donner le nom exact d'un élément.", example: "Nommer les trois acteurs d'une situation de travail." },
      { verb: "rappeler", gloss: "Redire une règle ou un principe appris.", example: "Rappeler les règles d'une réunion efficace." },
      { verb: "reconnaître", gloss: "Retrouver un élément déjà vu parmi plusieurs propositions.", example: "Reconnaître le bon intitulé parmi quatre propositions." },
    ],
  },
  {
    level: 2, name: "Comprendre",
    definition: "Donner du sens à une information : l'expliquer, la reformuler, la situer.",
    ask: "La personne doit-elle expliquer ou reformuler avec ses mots ?",
    proof: "La personne explique, reformule, résume ou donne un exemple qu'elle a trouvé elle-même.",
    pick: "expliquer avec ses mots",
    hesitation: "Entre « Comprendre » et « Appliquer » : si la personne doit le faire dans une situation, et pas seulement l'expliquer, passez à la marche 3.",
    verbs: [
      { verb: "expliquer", gloss: "Rendre une idée claire pour quelqu'un d'autre, avec ses mots.", example: "Expliquer pourquoi un fait et une interprétation ne se traitent pas de la même façon." },
      { verb: "reformuler", gloss: "Redire l'idée de l'autre autrement, sans la déformer.", example: "Reformuler le point de vue d'un collègue sans jugement." },
      { verb: "résumer", gloss: "Garder l'essentiel d'un texte ou d'un échange.", example: "Résumer un compte rendu en cinq lignes." },
      { verb: "classer", gloss: "Ranger des éléments selon un critère que l'on peut dire.", example: "Classer des remarques en faits, opinions et ressentis." },
      { verb: "comparer", gloss: "Dire ce qui rapproche et distingue deux éléments connus.", example: "Comparer deux façons d'accueillir un stagiaire." },
      { verb: "illustrer", gloss: "Donner un exemple concret qui montre l'idée.", example: "Illustrer un feedback utile par une situation vécue." },
      { verb: "décrire", gloss: "Dire comment est une chose ou comment elle se passe.", example: "Décrire le déroulé d'une réunion efficace." },
    ],
  },
  {
    level: 3, name: "Appliquer",
    definition: "Utiliser une méthode ou une règle dans une situation donnée.",
    ask: "La personne doit-elle faire, dans une situation proche de celle qu'elle a travaillée ?",
    proof: "On voit la personne exécuter la méthode, avec un résultat que l'on peut vérifier.",
    pick: "faire dans une situation",
    hesitation: "Entre « Appliquer » et « Analyser » : si la situation est nouvelle et qu'il faut d'abord la décortiquer, passez à la marche 4.",
    verbs: [
      { verb: "appliquer", gloss: "Mettre en pratique une méthode connue.", example: "Appliquer la méthode des quatre étapes pour traiter un désaccord." },
      { verb: "utiliser", gloss: "Se servir d'un outil, d'un modèle ou d'un gabarit.", example: "Utiliser la grille d'observation lors d'un suivi de stage." },
      { verb: "réaliser", gloss: "Produire un résultat en suivant les étapes.", example: "Réaliser un compte rendu à partir d'un modèle." },
      { verb: "rédiger", gloss: "Écrire un document en suivant une structure donnée.", example: "Rédiger une demande de formation avec le modèle fourni." },
      { verb: "mettre en œuvre", gloss: "Faire fonctionner une procédure en situation.", example: "Mettre en œuvre l'accueil d'un nouvel arrivant selon la procédure." },
      { verb: "calculer", gloss: "Obtenir un résultat chiffré avec une méthode donnée.", example: "Calculer la durée d'un parcours à partir de ses activités." },
      { verb: "conduire", gloss: "Mener une action de bout en bout en suivant un cadre.", example: "Conduire un entretien selon le guide fourni." },
    ],
  },
  {
    level: 4, name: "Analyser",
    definition: "Décomposer une situation ou un document, et repérer comment les parties se tiennent.",
    ask: "La personne doit-elle décomposer, distinguer, trouver des liens ou une cause ?",
    proof: "La personne sépare les éléments, justifie son découpage et montre les liens entre eux.",
    pick: "décomposer et trouver des liens",
    hesitation: "Entre « Analyser » et « Évaluer » : si la personne doit trancher selon des critères et défendre un choix, passez à la marche 5.",
    verbs: [
      { verb: "analyser", gloss: "Décomposer pour comprendre le fonctionnement ou les causes.", example: "Analyser les causes d'un désaccord récurrent dans une équipe." },
      { verb: "distinguer", gloss: "Séparer deux choses proches qu'on confond souvent.", example: "Distinguer les faits des interprétations dans un récit." },
      { verb: "différencier", gloss: "Montrer en quoi des éléments se ressemblent mais ne sont pas équivalents.", example: "Différencier une sanction d'une remarque de recadrage." },
      { verb: "repérer", gloss: "Trouver dans une situation les éléments utiles à l'analyse.", example: "Repérer les signaux d'un désaccord qui s'installe." },
      { verb: "relier", gloss: "Montrer le lien entre des éléments (cause, effet, dépendance).", example: "Relier chaque écart observé à sa cause probable." },
      { verb: "décomposer", gloss: "Découper un tout en parties et les nommer.", example: "Décomposer une situation de tutorat en tâches." },
      { verb: "organiser", gloss: "Structurer des éléments pour faire apparaître leur logique.", example: "Organiser les informations recueillies en trois axes." },
    ],
  },
  {
    level: 5, name: "Évaluer",
    definition: "Porter un jugement argumenté à partir de critères.",
    ask: "La personne doit-elle juger ou choisir, et justifier avec des critères ?",
    proof: "La personne donne son avis en s'appuyant sur des critères explicites que l'on peut contrôler.",
    pick: "juger selon des critères",
    hesitation: "Entre « Évaluer » et « Créer » : si la personne doit produire quelque chose de nouveau et non seulement le juger, passez à la marche 6.",
    verbs: [
      { verb: "évaluer", gloss: "Estimer la valeur d'une production selon des critères connus.", example: "Évaluer un compte rendu avec la grille de critères." },
      { verb: "juger", gloss: "Porter un avis tranché en s'appuyant sur des critères.", example: "Juger la pertinence d'une action de suivi proposée." },
      { verb: "critiquer", gloss: "Relever forces et faiblesses d'une production, avec arguments.", example: "Critiquer un plan d'action en indiquant ses points faibles." },
      { verb: "vérifier", gloss: "Contrôler qu'un résultat respecte les exigences.", example: "Vérifier qu'un programme contient toutes les mentions obligatoires." },
      { verb: "justifier", gloss: "Donner les raisons d'un choix, preuves à l'appui.", example: "Justifier le choix d'une modalité de formation." },
      { verb: "prioriser", gloss: "Classer des options par ordre d'importance selon des critères.", example: "Prioriser les actions d'amélioration selon leur effet." },
      { verb: "argumenter", gloss: "Défendre une position avec des raisons solides.", example: "Argumenter le report d'une réunion devant son responsable." },
    ],
  },
  {
    level: 6, name: "Créer",
    definition: "Assembler des éléments pour produire quelque chose de nouveau et cohérent.",
    ask: "La personne doit-elle produire quelque chose de nouveau, à partir de plusieurs éléments ?",
    proof: "La personne produit un résultat original et cohérent, qui répond à un besoin donné.",
    pick: "produire du nouveau",
    hesitation: "Entre « Créer » et « Évaluer » : une production demande aussi de la juger. Prévoyez un critère de réussite pour que le résultat reste observable.",
    verbs: [
      { verb: "concevoir", gloss: "Imaginer et construire une solution pour un besoin donné.", example: "Concevoir un parcours d'accueil pour un nouvel arrivant." },
      { verb: "élaborer", gloss: "Construire pas à pas un document ou un plan complet.", example: "Élaborer un plan d'action de suivi vérifiable." },
      { verb: "produire", gloss: "Fabriquer un résultat nouveau à partir d'éléments divers.", example: "Produire un guide de tutorat adapté à son service." },
      { verb: "planifier", gloss: "Organiser dans le temps une suite d'actions cohérente.", example: "Planifier une réunion de suivi sur trois mois." },
      { verb: "formuler", gloss: "Mettre en mots une proposition nouvelle et précise.", example: "Formuler un objectif d'amélioration mesurable." },
      { verb: "proposer", gloss: "Avancer une solution argumentée à un problème.", example: "Proposer une solution à un désaccord entre deux services." },
      { verb: "construire", gloss: "Assembler des éléments en un ensemble nouveau.", example: "Construire un tableau de bord de suivi de stage." },
    ],
  },
];

/** Critères SMART : aide-mémoire avec exemples (non enregistrés dans le projet à ce jour). */
export const SMART_HINTS: readonly { key: string; name: string; description: string; example: string }[] = [
  { key: "specific", name: "Spécifique", description: "Objectif clair et précis", example: "Au lieu de « gérer un désaccord », écrivez « distinguer les faits des interprétations dans le récit d'un désaccord »." },
  { key: "measurable", name: "Mesurable", description: "Critère de réussite observable", example: "« Identifier au moins 4 faits sur 5 dans un récit de 10 lignes » ou « réussir la grille d'observation avec 80 % des critères »." },
  { key: "achievable", name: "Atteignable", description: "Réaliste pour ce public", example: "Tenez compte du niveau de départ : « après le module 2 », « pour des encadrants sans formation préalable »." },
  { key: "relevant", name: "Pertinent", description: "Lié à un besoin du poste", example: "« Prépare à conduire l'entretien annuel de son équipe dès la prise de poste »." },
  { key: "timebound", name: "Temporel", description: "Délai ou durée définis", example: "« À l'issue des 3 séances de 2 h », « avant le bilan de fin de stage »." },
];

const norm = (s: string) => s.trim().toLowerCase();
const ALL = BLOOM_LEVELS.flatMap((l) => l.verbs.map((v) => ({ ...v, level: l.level })));

/** Verbe de la liste (ou null). Comparaison sans casse. */
export function findVerb(verb: string): (BloomVerb & { level: BloomLevel["level"] }) | null {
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
export function bloomLevelOf(label: string): BloomLevel | null {
  const v = findVerb(splitObjective(label).verb);
  return v ? BLOOM_LEVELS[v.level - 1]! : null;
}

/** Intitulé d'objectif : verbe à l'infinitif avec une majuscule, puis le complément. */
export function composeObjective(verb: string, complement: string): string {
  const v = verb.trim();
  const c = complement.trim();
  const head = v.charAt(0).toUpperCase() + v.slice(1);
  return c ? `${head} ${c}` : head;
}
