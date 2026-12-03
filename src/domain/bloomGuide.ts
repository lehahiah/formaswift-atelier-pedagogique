/**
 * Aide au choix du verbe d'action (taxonomie de Bloom révisée) : définition, question à se poser, preuve observable, phrase
 * d'aide et hésitation de chaque marche ; sens et exemple de chaque verbe ; aide-mémoire SMART. Textes rédigés par FormaSwift,
 * PROVISOIRES (voir references/SOURCES.md). Chargé seulement par l'interface qui les affiche ; les marches et les verbes
 * viennent de `bloom.ts`, seule source de vérité.
 */
import { BLOOM_STEPS, findVerb, type BloomStep } from "./bloom.ts";

export interface BloomVerb { verb: string; gloss: string; example: string }
export interface BloomLevel extends Omit<BloomStep, "verbs"> {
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

const TEXTS: readonly Pick<BloomLevel, "definition" | "ask" | "proof" | "pick" | "hesitation">[] = [
  {
    definition: "Retrouver une information telle qu'elle a été apprise.",
    ask: "Faut-il simplement retrouver ou reconnaître une information ?",
    proof: "La personne cite, nomme ou reconnaît, sans avoir à l'expliquer.",
    pick: "retrouver une information apprise",
    hesitation: "Entre « Se souvenir » et « Comprendre » : si la personne doit dire la chose avec ses propres mots, passez à la marche 2.",
  },
  {
    definition: "Donner du sens à une information : l'expliquer, la reformuler, la situer.",
    ask: "La personne doit-elle expliquer ou reformuler avec ses mots ?",
    proof: "La personne explique, reformule, résume ou donne un exemple qu'elle a trouvé elle-même.",
    pick: "expliquer avec ses mots",
    hesitation: "Entre « Comprendre » et « Appliquer » : si la personne doit le faire dans une situation, et pas seulement l'expliquer, passez à la marche 3.",
  },
  {
    definition: "Utiliser une méthode ou une règle dans une situation donnée.",
    ask: "La personne doit-elle faire, dans une situation proche de celle qu'elle a travaillée ?",
    proof: "On voit la personne exécuter la méthode, avec un résultat que l'on peut vérifier.",
    pick: "faire dans une situation",
    hesitation: "Entre « Appliquer » et « Analyser » : si la situation est nouvelle et qu'il faut d'abord la décortiquer, passez à la marche 4.",
  },
  {
    definition: "Décomposer une situation ou un document, et repérer comment les parties se tiennent.",
    ask: "La personne doit-elle décomposer, distinguer, trouver des liens ou une cause ?",
    proof: "La personne sépare les éléments, justifie son découpage et montre les liens entre eux.",
    pick: "décomposer et trouver des liens",
    hesitation: "Entre « Analyser » et « Évaluer » : si la personne doit trancher selon des critères et défendre un choix, passez à la marche 5.",
  },
  {
    definition: "Porter un jugement argumenté à partir de critères.",
    ask: "La personne doit-elle juger ou choisir, et justifier avec des critères ?",
    proof: "La personne donne son avis en s'appuyant sur des critères explicites que l'on peut contrôler.",
    pick: "juger selon des critères",
    hesitation: "Entre « Évaluer » et « Créer » : si la personne doit produire quelque chose de nouveau et non seulement le juger, passez à la marche 6.",
  },
  {
    definition: "Assembler des éléments pour produire quelque chose de nouveau et cohérent.",
    ask: "La personne doit-elle produire quelque chose de nouveau, à partir de plusieurs éléments ?",
    proof: "La personne produit un résultat original et cohérent, qui répond à un besoin donné.",
    pick: "produire du nouveau",
    hesitation: "Entre « Créer » et « Évaluer » : une production demande aussi de la juger. Prévoyez un critère de réussite pour que le résultat reste observable.",
  },
];

/** Sens et exemple de chaque verbe : [sens, exemple]. */
const VERBS: Readonly<Record<string, readonly [string, string]>> = {
  "citer": ["Donner de mémoire un élément précis.", "Citer les cinq mentions obligatoires d'un programme de formation."],
  "définir": ["Énoncer le sens d'un terme tel qu'il est enseigné.", "Définir ce qu'est un indicateur de résultat."],
  "énumérer": ["Donner la liste des éléments, sans les commenter.", "Énumérer les étapes d'un entretien annuel."],
  "identifier": ["Repérer un élément parmi d'autres. Au niveau 1, il est reconnu tel quel.", "Identifier les documents à remettre au stagiaire."],
  "nommer": ["Donner le nom exact d'un élément.", "Nommer les trois acteurs d'une situation de travail."],
  "rappeler": ["Redire une règle ou un principe appris.", "Rappeler les règles d'une réunion efficace."],
  "reconnaître": ["Retrouver un élément déjà vu parmi plusieurs propositions.", "Reconnaître le bon intitulé parmi quatre propositions."],
  "expliquer": ["Rendre une idée claire pour quelqu'un d'autre, avec ses mots.", "Expliquer pourquoi un fait et une interprétation ne se traitent pas de la même façon."],
  "reformuler": ["Redire l'idée de l'autre autrement, sans la déformer.", "Reformuler le point de vue d'un collègue sans jugement."],
  "résumer": ["Garder l'essentiel d'un texte ou d'un échange.", "Résumer un compte rendu en cinq lignes."],
  "classer": ["Ranger des éléments selon un critère que l'on peut dire.", "Classer des remarques en faits, opinions et ressentis."],
  "comparer": ["Dire ce qui rapproche et distingue deux éléments connus.", "Comparer deux façons d'accueillir un stagiaire."],
  "illustrer": ["Donner un exemple concret qui montre l'idée.", "Illustrer un feedback utile par une situation vécue."],
  "décrire": ["Dire comment est une chose ou comment elle se passe.", "Décrire le déroulé d'une réunion efficace."],
  "appliquer": ["Mettre en pratique une méthode connue.", "Appliquer la méthode des quatre étapes pour traiter un désaccord."],
  "utiliser": ["Se servir d'un outil, d'un modèle ou d'un gabarit.", "Utiliser la grille d'observation lors d'un suivi de stage."],
  "réaliser": ["Produire un résultat en suivant les étapes.", "Réaliser un compte rendu à partir d'un modèle."],
  "rédiger": ["Écrire un document en suivant une structure donnée.", "Rédiger une demande de formation avec le modèle fourni."],
  "mettre en œuvre": ["Faire fonctionner une procédure en situation.", "Mettre en œuvre l'accueil d'un nouvel arrivant selon la procédure."],
  "calculer": ["Obtenir un résultat chiffré avec une méthode donnée.", "Calculer la durée d'un parcours à partir de ses activités."],
  "conduire": ["Mener une action de bout en bout en suivant un cadre.", "Conduire un entretien selon le guide fourni."],
  "analyser": ["Décomposer pour comprendre le fonctionnement ou les causes.", "Analyser les causes d'un désaccord récurrent dans une équipe."],
  "distinguer": ["Séparer deux choses proches qu'on confond souvent.", "Distinguer les faits des interprétations dans un récit."],
  "différencier": ["Montrer en quoi des éléments se ressemblent mais ne sont pas équivalents.", "Différencier une sanction d'une remarque de recadrage."],
  "repérer": ["Trouver dans une situation les éléments utiles à l'analyse.", "Repérer les signaux d'un désaccord qui s'installe."],
  "relier": ["Montrer le lien entre des éléments (cause, effet, dépendance).", "Relier chaque écart observé à sa cause probable."],
  "décomposer": ["Découper un tout en parties et les nommer.", "Décomposer une situation de tutorat en tâches."],
  "organiser": ["Structurer des éléments pour faire apparaître leur logique.", "Organiser les informations recueillies en trois axes."],
  "évaluer": ["Estimer la valeur d'une production selon des critères connus.", "Évaluer un compte rendu avec la grille de critères."],
  "juger": ["Porter un avis tranché en s'appuyant sur des critères.", "Juger la pertinence d'une action de suivi proposée."],
  "critiquer": ["Relever forces et faiblesses d'une production, avec arguments.", "Critiquer un plan d'action en indiquant ses points faibles."],
  "vérifier": ["Contrôler qu'un résultat respecte les exigences.", "Vérifier qu'un programme contient toutes les mentions obligatoires."],
  "justifier": ["Donner les raisons d'un choix, preuves à l'appui.", "Justifier le choix d'une modalité de formation."],
  "prioriser": ["Classer des options par ordre d'importance selon des critères.", "Prioriser les actions d'amélioration selon leur effet."],
  "argumenter": ["Défendre une position avec des raisons solides.", "Argumenter le report d'une réunion devant son responsable."],
  "concevoir": ["Imaginer et construire une solution pour un besoin donné.", "Concevoir un parcours d'accueil pour un nouvel arrivant."],
  "élaborer": ["Construire pas à pas un document ou un plan complet.", "Élaborer un plan d'action de suivi vérifiable."],
  "produire": ["Fabriquer un résultat nouveau à partir d'éléments divers.", "Produire un guide de tutorat adapté à son service."],
  "planifier": ["Organiser dans le temps une suite d'actions cohérente.", "Planifier une réunion de suivi sur trois mois."],
  "formuler": ["Mettre en mots une proposition nouvelle et précise.", "Formuler un objectif d'amélioration mesurable."],
  "proposer": ["Avancer une solution argumentée à un problème.", "Proposer une solution à un désaccord entre deux services."],
  "construire": ["Assembler des éléments en un ensemble nouveau.", "Construire un tableau de bord de suivi de stage."],
};

/** Marches complètes, pour l'aide au choix. */
export const BLOOM_LEVELS: readonly BloomLevel[] = BLOOM_STEPS.map((s, i) => ({
  ...s, ...TEXTS[i]!,
  verbs: s.verbs.map((verb) => { const [gloss, example] = VERBS[verb] ?? ["", ""]; return { verb, gloss, example }; }),
}));

/** Verbe de la liste avec son sens et son exemple (ou null). */
export function verbGuide(verb: string): (BloomVerb & { level: BloomStep["level"] }) | null {
  const v = findVerb(verb);
  return v ? { ...BLOOM_LEVELS[v.level - 1]!.verbs.find((x) => x.verb === v.verb)!, level: v.level } : null;
}

/** Critères SMART : aide-mémoire avec exemples. */
export const SMART_HINTS: readonly { key: string; name: string; description: string; example: string }[] = [
  { key: "specific", name: "Spécifique", description: "Objectif clair et précis", example: "Au lieu de « gérer un désaccord », écrivez « distinguer les faits des interprétations dans le récit d'un désaccord »." },
  { key: "measurable", name: "Mesurable", description: "Critère de réussite observable", example: "« Identifier au moins 4 faits sur 5 dans un récit de 10 lignes » ou « réussir la grille d'observation avec 80 % des critères »." },
  { key: "achievable", name: "Atteignable", description: "Réaliste pour ce public", example: "Tenez compte du niveau de départ : « après le module 2 », « pour des encadrants sans formation préalable »." },
  { key: "relevant", name: "Pertinent", description: "Lié à un besoin du poste", example: "« Prépare à conduire l'entretien annuel de son équipe dès la prise de poste »." },
  { key: "timebound", name: "Temporel", description: "Délai ou durée définis", example: "« À l'issue des 3 séances de 2 h », « avant le bilan de fin de stage »." },
];
