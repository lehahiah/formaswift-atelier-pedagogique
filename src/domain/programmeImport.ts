/**
 * Import d'un programme ou d'un syllabus existant (G2-32) : repérage, dans le texte du document, du titre, du public, des prérequis,
 * de la durée annoncée, des objectifs, du plan (séquences, activités, formats, durées) et des mentions du programme.
 * Règles locales, lisibles et contestables ; rien n'est inventé : une valeur absente reste absente, un format n'est proposé que
 * si un mot du document le désigne, l'écart entre la durée annoncée et les durées trouvées est montré sans être comblé.
 * Le texte d'entrée a une ligne par paragraphe ou par rangée de tableau (cellules séparées par une tabulation). Domaine pur.
 */
import type { ProjectData } from "./schema.ts";
import type { OfferSchemaMini } from "./schema-mini.ts";
import type { z } from "zod/mini";
import { createProject } from "./project.ts";
import { addObjective, adviseObjective } from "./objectives.ts";
import { bloomLevelOf } from "./bloom.ts";
import { addActivity, addSequence, updateActivity } from "./scenario.ts";
import type { ACTIVITY_FORMATS } from "./constants.ts";

type Offer = z.infer<typeof OfferSchemaMini>;
type Format = (typeof ACTIVITY_FORMATS)[number];
export type OfferField = "prerequisites" | "durationText" | "modalitiesText" | "methodsText" | "evaluationText" | "sanction" | "price" | "accessDelay" | "groupSize" | "schedule" | "trainers" | "financing" | "results" | "refPedagogical" | "refAdministrative";
export type OrgField = "handicap" | "contact";

export interface DraftObjective { label: string; level?: { level: number; name: string }; warn?: string; suggestion?: string }
export interface DraftActivity { title: string; durationMin: number | null; format: Format | null; formatWord?: string }
export interface DraftSequence { title: string; announcedMin: number | null; activities: DraftActivity[] }
export interface ProgrammeDraft {
  title: string;
  audience?: string;
  noPrerequisites?: boolean;
  announcedMin: number | null;
  objectives: DraftObjective[];
  sequences: DraftSequence[];
  offer: Partial<Record<OfferField, string>>;
  org: Partial<Record<OrgField, string>>;
  updatedOn?: string;
}

/* ---------- Normalisation ---------- */
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "'");
const clean = (s: string) => s.replace(/[  ]+/g, " ").trim();
const BULLET = /^\s*(?:[-•*–·▪►➢➤✓✔o□●○◦■▶›»>]|\d{1,2}[.)]|[a-z][.)])\s+/i;
const stripBullet = (s: string) => s.replace(BULLET, "").trim();
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Durées ---------- */
/** Durée en minutes lue dans un texte (« 1 h 30 », « 1h30 », « 2 heures », « 3,5 h », « 45 min », « 45' ») ; null si aucune. Les jours ne sont jamais convertis. */
export function parseDuration(s: string): number | null {
  // horaires (« 8h30-12h30 », « de 9h à 17h », « 8H30/12H30 ») : ce ne sont pas des durées
  const t = fold(s).replace(/\b\d{1,2}\s*h\s*\d{0,2}\s*(?:-|–|\/|a)\s*\d{1,2}\s*h\s*\d{0,2}/g, " ").replace(/\bde\s+\d{1,2}\s*h\s*\d{0,2}\b/g, " ");
  let m = t.match(/(\d{1,3})\s*h(?:eures?)?\s*(\d{2})\b/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = t.match(/(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:h\b|heures?\b|hrs?\b)/);
  if (m) return Math.round(Number(m[1]!.replace(",", ".")) * 60);
  m = t.match(/(\d{1,3})\s*(?:min(?:utes?)?\b|mn\b|['′])/);
  if (m) return Number(m[1]);
  return null;
}
const DURATION_ONLY = /^\(?\s*(?:\d{1,3}(?:[.,]\d{1,2})?\s*(?:h|heures?|hrs?)(?:\s*\d{2})?|\d{1,3}\s*(?:min(?:utes?)?|mn|['′]))\s*\)?$/i;
/** Retire d'un intitulé l'indication de durée et ses séparateurs (« (30 min) », « : 1 h 30 », « – 2h »). */
const stripDuration = (s: string) => clean(s
  .replace(/\s*[([]\s*\d{1,3}(?:[.,]\d{1,2})?\s*(?:h|heures?|hrs?|min(?:utes?)?|mn|['′])(?:\s*\d{2})?\s*(?:min)?\s*[)\]]/gi, "")
  .replace(/\s*[-–:,]?\s*\d{1,3}(?:[.,]\d{1,2})?\s*(?:h|heures?)\s*\d{0,2}\s*(?:min)?\s*$/i, "")
  .replace(/\s*[-–:,]?\s*\d{1,3}\s*(?:min(?:utes?)?|mn|['′])\s*$/i, "")
  .replace(/^\d{1,3}(?:[.,]\d{1,2})?\s*(?:h|heures?)\s*\d{0,2}\s*[-–:]\s*/i, "")
  .replace(/^\d{1,3}\s*(?:min(?:utes?)?|mn)\s*[-–:]\s*/i, "")
  .replace(/\s*[-–:]\s*$/, ""));

/* ---------- Formats ---------- */
const FORMAT_WORDS: [RegExp, Format][] = [
  [/mise en situation|jeu de role|jeux de role|simulation|cas pratique|exercice pratique|pratique guidee|entrainement|demonstration/, "situation"],
  [/atelier|travail en (?:sous-?)?groupe|travaux en (?:sous-?)?groupe|tour de table|etude de cas|brainstorm|echange|debat|partage d'experience|world cafe|reflexion collective|co-?developpement/, "groupe"],
  [/travail individuel|exercice individuel|autodiagnostic|auto-?diagnostic|auto-?evaluation|qcm|quiz|test de positionnement|lecture/, "individuel"],
  [/apport|expose|presentation|cours\b|conference|theori|video|diaporama/, "apport"],
];
/** Format proposé d'après le premier mot reconnu dans le texte ; null si aucun mot ne le désigne. */
export function guessFormat(s: string): { format: Format; word: string } | null {
  const t = fold(s);
  let best: { format: Format; word: string; at: number } | null = null;
  for (const [re, f] of FORMAT_WORDS) {
    const m = re.exec(t);
    if (m && (!best || m.index < best.at)) best = { format: f, word: m[0], at: m.index };
  }
  return best ? { format: best.format, word: best.word } : null;
}

/* ---------- Rubriques ---------- */
type Key = "title" | "audience" | "prereq" | "duration" | "objectives" | "plan" | OfferField | OrgField | "updatedOn" | "ignore";
/** Intitulés de rubrique reconnus (texte replié : minuscules, sans accents). L'ordre compte : le plus précis d'abord. */
const HEADINGS: [RegExp, Key][] = [
  [/^(?:intitule|titre)(?: de la formation| du programme)?$/, "title"],
  [/^(?:public(?: vise| concerne| cible| beneficiaire)?s?|publics?|pour qui|destinataires?|participants)$|^publics? (?:vises?|concernes?|cibles?)\b/, "audience"],
  [/^pre-?requis(?: et modalites d'acces)?$|^prerequis$|^niveau requis$/, "prereq"],
  [/^duree(?: de la formation| totale)?$/, "duration"],
  [/^objectifs?(?: pedagogiques?| de la formation| operationnels?| professionnels?| vises)*$|^competences visees$|^a l'issue de la formation/, "objectives"],
  [/^(?:programme|contenus?|deroule|deroulement|plan|progression|sequencage|deroule pedagogique)(?: (?:detaille|pedagogique|de la formation|de formation|developpe))?$|^syllabus$/, "plan"],
  [/^(?:modalites|methodes|moyens) d'evaluation$|^modalites d'evaluation(?: des acquis)?$|^evaluation(?: des acquis)?$|^suivi et evaluation$|^modalites de suivi et d'evaluation$|^evaluations? (?:de la formation|des acquis|des apprentissages|ecrite|orale|finale)\b|^modalites d'evaluation\b/, "evaluationText"],
  [/^evaluation pre-?formative$|^positionnement$/, "ignore"],
  [/^(?:methodes|moyens|outils) (?:pedagogiques|mobilises|et outils pedagogiques)$|^methodes et moyens pedagogiques$|^moyens pedagogiques et techniques$|^methodes mobilisees$|^(?:outils|methodes|moyens)(?: (?:et|&) (?:outils|methodes|moyens))? (?:pedagogiques|mobilises)$/, "methodsText"],
  [/^modalites(?: pedagogiques| de formation| d'organisation| de deroulement)?$|^format$|^lieu$|^modalite$/, "modalitiesText"],
  [/^(?:sanction|validation|certification|attestation)(?: de la formation| visee| delivree)?$/, "sanction"],
  [/^(?:tarifs?|prix|cout(?: de la formation)?|cout pedagogique)$|^tarifs? (?:\d|20\d\d|formations?|de la formation|inter|intra)/, "price"],
  [/^delais? d'acces$|^modalites et delais d'acces$|^modalites d'acces$|^modalites d'inscription$|^inscriptions?(?: et delais?\b.*)?$/, "accessDelay"],
  [/^(?:effectifs?|nombre de participants|taille du groupe|nombre de stagiaires)$/, "groupSize"],
  [/^horaires?$/, "schedule"],
  [/^(?:formateurs?|formatrices?|formateurs? et formatrices?|intervenants?|intervenant\(e\)s?|animateurs?|formateur referent)$|^qualification des (?:formateurs|intervenants)$|^profil des? (?:formateurs?|intervenants?)$/, "trainers"],
  [/^(?:financements?|prise en charge|modalites de financement)$/, "financing"],
  [/^(?:resultats|indicateurs(?: de resultats)?|taux de satisfaction|chiffres cles)$/, "results"],
  [/^referent pedagogique$/, "refPedagogical"],
  [/^referent administratif$/, "refAdministrative"],
  [/^accessibilite\b|^(?:personnes en situation de )?handicap$|^referente? handicap$|^referent\(e\) handicap$/, "handicap"],
  [/^contacts?$|^renseignements$|^besoin d'informations?\b|^pour (?:tout renseignement|nous contacter)\b/, "contact"],
  [/^(?:date de )?mis(?:e)? a jour(?: le)?$|^derniere mise a jour$|^version(?: du)?$/, "updatedOn"],
];
function headingOf(raw: string): { key: Key; value: string } | null {
  const line = clean(raw.replace(/\t/g, " : "));
  // « Mis à jour le 15/10/2026 » : la date suit l'intitulé sans deux-points
  const up = fold(line).match(/^(?:date de )?(?:mis|mise|derniere mise) a jour(?: le)?\s*:?\s*(\d.*)$/);
  if (up) return { key: "updatedOn", value: up[1]! };
  // « Rubrique : valeur » ou « Rubrique » seule (éventuellement suivie de « : »)
  const m = line.match(/^([^:]{2,60}?)\s*:\s*(.*)$/);
  // sans deux-points, une fin de phrase (« formateurs. ») ou une suite de ligne en minuscule n'est pas une rubrique
  if (!m && (/[.;,]$/.test(line) || /^[a-zà-ÿœ]/.test(line))) return null;
  const cand = [m ? m[1]! : line.replace(/\s*:$/, "")];
  for (const label of cand) {
    const f = fold(stripBullet(label)).replace(/[.]$/, "").trim();
    for (const [re, key] of HEADINGS) if (re.test(f)) return { key, value: m ? clean(m[2]!) : "" };
  }
  return null;
}
/** Rubrique non reconnue (« LES PLUS DE CETTE FORMATION », « Documents : ») : elle ferme la rubrique précédente sans rien remplir. */
function genericHeading(raw: string): "caps" | "colon" | null {
  const t = clean(raw);
  if (!t || raw.includes("\t") || BULLET.test(raw) || t.length > 70) return null;
  const letters = t.replace(/[^A-Za-zÀ-ÖØ-öø-ÿŒœ]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase() && !/\d{3}/.test(t)) return "caps";
  return /^[A-ZÀ-ÖØ-Þ][^:.;]{2,60}:$/.test(t) ? "colon" : null;
}

/* ---------- Plan ---------- */
const SEQ_START = /^(?:jour|journee|demi-journee|module|sequence|partie|seance|session|etape|chapitre|bloc|unite|theme|matin(?:ee)?|apres-midi|j\d|m\d|s\d)\b/;
const NUMBERED_TOP = /^(?:\d{1,2}|[IVX]{1,4})(?:\s*[.)\-–]\s*\S|\s+[A-ZÀ-Ý])/;
const isSeqLine = (raw: string) => !BULLET.test(raw) && (SEQ_START.test(fold(raw.trim())) || NUMBERED_TOP.test(raw.trim()) && !/^\d{1,2}[.,]\d/.test(raw.trim()));

function parseObjectives(lines: string[], firstValue: string): DraftObjective[] {
  const items: string[] = [];
  const src = firstValue ? [firstValue, ...lines] : lines;
  for (const raw of src) {
    const l = clean(raw.replace(/\t/g, " "));
    if (!l) continue;
    if (/capables? de\s*:?\s*$|^a l'issue|^a la fin de la formation|^au terme de la formation/.test(fold(l)) && !BULLET.test(raw)) continue;
    const prev = items[items.length - 1];
    // une ligne qui commence par une minuscule, sans puce, continue l'objectif précédent (retour à la ligne du document)
    if (prev !== undefined && !BULLET.test(raw) && /^[a-zàâçéèêëîïôûùüÿœ]/.test(l) && !/[.;]$/.test(prev)) items[items.length - 1] = `${prev} ${l}`;
    else items.push(stripBullet(l));
  }
  return items.map((t) => capital(t.replace(/[;,.]+$/, "").trim())).filter((t) => t.length >= 4).map((label) => {
    const b = bloomLevelOf(label);
    const vague = adviseObjective(label).find((a) => a.code === "OBJECTIF_VAGUE");
    const o: DraftObjective = { label };
    if (b) o.level = { level: b.level, name: b.name };
    if (vague) { o.warn = "Verbe peu observable"; const s = suggestObjective(label); if (s) o.suggestion = s; }
    return o;
  });
}

/** Reformulation proposée pour un verbe peu observable (le concepteur l'accepte ou non). */
const REPLACEMENTS: [RegExp, string][] = [
  [/^(?:savoir|etre capable de|etre en mesure de)\s+/i, ""],
  [/^(?:connaitre|decouvrir)\s+/i, "Identifier "],
  [/^(?:comprendre|apprehender)\s+/i, "Expliquer "],
  [/^maitriser\s+/i, "Appliquer "],
];
function suggestObjective(label: string): string | null {
  const f = fold(label);
  const sens = f.match(/^(?:etre sensibilise|se familiariser|s'impregner)e?s?\s+(a la|a l'|aux|au|a|avec|de la|des|du|de)\s*/);
  if (sens) {
    const prep = label.slice(0, sens[0].length).trim().split(/\s+/).slice(-(sens[1]!.includes(" ") ? 2 : 1)).join(" ");
    const p = /^(?:avec|de|du|des|de la)$/i.test(sens[1]!) ? "à" : prep;
    return `Identifier les enjeux liés ${p}${p.endsWith("'") ? "" : " "}${label.slice(sens[0].length).trim()}`;
  }
  for (const [re, rep] of REPLACEMENTS) {
    const m = f.match(re);
    if (m) { const rest = label.slice(m[0].length).trim(); const s = capital(rep ? `${rep}${rest}` : rest); return s && s !== label ? s : null; }
  }
  return null;
}

interface Cols { seq: number; title: number; format: number; duration: number }
function headerCols(cells: string[]): Cols | null {
  const f = cells.map(fold);
  const find = (re: RegExp) => f.findIndex((c) => re.test(c));
  const duration = find(/^(?:duree|temps|duree estimee)/);
  const title = find(/^(?:activites?|contenus?|themes?|intitule|deroule|description|objet)/);
  const seq = find(/^(?:sequences?|modules?|jours?|seances?|parties?|etapes?|horaires?)/), format = find(/^(?:formats?|methodes?|modalites?|type|methode pedagogique)/);
  // un en-tête de tableau a au moins deux intitulés de colonne et aucune valeur (« Durée | 7 h » est une rubrique, pas un en-tête)
  if ([duration, title, seq, format].filter((i) => i >= 0).length < 2 || cells.some((c) => DURATION_ONLY.test(c))) return null;
  return { seq: find(/^(?:sequences?|modules?|jours?|seances?|parties?|etapes?|horaires?)/), title, format: find(/^(?:formats?|methodes?|modalites?|type|methode pedagogique)/), duration };
}

function parsePlan(lines: string[]): DraftSequence[] {
  const seqs: DraftSequence[] = [];
  const st: { cur: DraftSequence | null } = { cur: null };
  let cols: Cols | null = null;
  const auto = new Set<DraftSequence>();
  const seq = (title: string, announcedMin: number | null) => { const n: DraftSequence = { title, announcedMin, activities: [] }; st.cur = n; seqs.push(n); return n; };
  const act = (text: string, durationMin: number | null, formatText?: string) => {
    const title = capital(stripDuration(stripBullet(text)).replace(/[;.]+$/, ""));
    if (!title) return;
    const g = guessFormat(formatText || title);
    (st.cur ?? (() => { const n = seq("Séquence 1", null); auto.add(n); return n; })()).activities.push({ title, durationMin, format: g?.format ?? null, ...(g ? { formatWord: g.word } : {}) });
  };
  // plan en liste à puces : une ligne sans puce (qui ne prolonge pas la précédente) est l'intitulé d'une partie
  const bulleted = lines.filter((l) => BULLET.test(l)).length >= 3;
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!clean(line)) continue;
    const cells = line.split("\t").map(clean);
    if (cells.length >= 2) {
      const h = headerCols(cells);
      if (h) { cols = h; continue; }
      const durIdx = cols && cols.duration >= 0 ? cols.duration : cells.findIndex((c) => DURATION_ONLY.test(c));
      const dur = durIdx >= 0 && cells[durIdx] ? parseDuration(cells[durIdx]!) : null;
      if (cols && cols.seq >= 0 && cells[cols.seq] && cols.seq !== cols.title) {
        const name = cells[cols.seq]!;
        if (!st.cur || st.cur.title !== name) seq(capital(stripDuration(name)), null);
      }
      const titleCell = cols && cols.title >= 0 ? cells[cols.title] ?? "" : cells.filter((_, i) => i !== durIdx && (!cols || (i !== cols.format && i !== cols.seq))).join(" : ");
      const formatCell = cols && cols.format >= 0 ? cells[cols.format] : undefined;
      // une rangée sans activité mais avec un intitulé de séquence (cellule unique remplie) ouvre une séquence
      if (!titleCell) continue;
      if (!cols && isSeqLine(titleCell) && dur === null) { seq(capital(stripDuration(titleCell)), null); continue; }
      act(titleCell, dur, formatCell);
      continue;
    }
    const text = clean(line);
    // une ligne d'horaires seuls (« 8h30-12h30 13h30-16h30 ») ne décrit pas d'activité
    if (/^[\d\s.hH:/–\-àa]+$/.test(text) && /\d\s*h/i.test(text)) continue;
    if (isSeqLine(text) || !BULLET.test(line) && genericHeading(line) && !/:$/.test(text) || bulleted && !BULLET.test(line) && /^[A-ZÀ-Ý0-9]/.test(text) && parseDuration(text) === null && text.length < 160) {
      const announced = parseDuration(text);
      seq(capital(stripDuration(text.replace(/[:]\s*$/, ""))), announced);
      continue;
    }
    if (!BULLET.test(line) && /:$/.test(text) && text.length < 90) { seq(capital(text.replace(/:$/, "").trim()), null); continue; }
    const prev = st.cur?.activities[st.cur.activities.length - 1];
    // suite de l'intitulé d'une séquence (« MODULE 1 : apprendre … » / « et la confiance dans le groupe »)
    if (st.cur && !prev && !BULLET.test(line) && /^[a-zàâçéèêëîïôûùüÿœ]/.test(text)) { st.cur.title = `${st.cur.title} ${text}`; continue; }
    // retour à la ligne d'un intitulé d'activité
    if (prev && !BULLET.test(line) && /^[a-zàâçéèêëîïôûùüÿœ(]/.test(text) && parseDuration(text) === null) { prev.title = `${prev.title} ${text}`; continue; }
    act(text, parseDuration(text));
  }
  // une phrase d'introduction avant la première séquence nommée (« 3 modules de 7 heures… ») n'est pas une séquence
  const named = seqs.filter((s) => !auto.has(s));
  return seqs.filter((s) => (s.activities.length > 0 || s.announcedMin !== null) && !(auto.has(s) && named.length > 0 && s.activities.length <= 2));
}

/* ---------- Extraction ---------- */
const GENERIC_TITLE = /^(?:programme(?: de (?:la )?formation)?|fiche (?:programme|formation|pedagogique)|syllabus|formation|plan de formation|catalogue|page \d+|\d+)$/;
function parseUpdated(s: string): string | undefined {
  const m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  return iso ? iso[0] : undefined;
}

export function extractProgramme(text: string): ProgrammeDraft {
  // puces de toute sorte (« ● », « › », « > », suivies d'une tabulation ou d'espaces) ramenées à « - »
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.replace(/^\s*[•●○◦▪■□►▶➢➤✓✔›»>·]\s*\t?\s*/, "- "));
  const draft: ProgrammeDraft = { title: "", announcedMin: null, objectives: [], sequences: [], offer: {}, org: {} };
  type Block = { key: Key; value: string; lines: string[]; label?: string };
  const blocks: Block[] = [];
  const head: string[] = [];
  let cur: Block | null = null;
  for (const raw of lines) {
    // « Programme de formation » en tête du document est un surtitre, pas la rubrique du plan
    if (blocks.length === 0 && GENERIC_TITLE.test(fold(clean(raw)))) { head.push(raw); continue; }
    // l'en-tête d'un tableau de plan (« Séquence | Activité | Durée ») ouvre la rubrique du plan
    if (raw.includes("\t") && headerCols(raw.split("\t").map(clean)) && cur?.key !== "plan") { cur = { key: "plan", value: "", lines: [raw] }; blocks.push(cur); continue; }
    const h = clean(raw) ? headingOf(raw) : null;
    // une ligne de plan (« Module 1 : … ») n'est jamais une rubrique, même si son intitulé ressemble à un mot reconnu
    // dans le plan, une ligne de séquence ou une ligne à puce n'est jamais une rubrique (« - Évaluation finale : QCM (1 h) »)
    if (h && !(cur?.key === "plan" && (isSeqLine(clean(raw)) || BULLET.test(raw)) && h.key !== "plan")) {
      // deux rubriques de même nature à la suite (« Évaluation de la formation », « Évaluation écrite ») : une seule
      if (cur && cur.key === h.key && h.key !== "plan") { cur.lines.push(h.value ? clean(raw) : clean(raw).replace(/\s*:$/, "")); continue; }
      cur = { key: h.key, value: h.value, lines: [], label: fold(clean(raw)) }; blocks.push(cur); continue;
    }
    // une rubrique inconnue ferme la précédente (sauf dans le plan, où une ligne en capitales est un intitulé de partie)
    // « Utilisation des supports suivants : » dans un texte de rubrique est un sous-titre : seules les rubriques courtes (objectifs, public…) se ferment ainsi
    const g = !h && cur && cur.key !== "plan" ? genericHeading(raw) : null;
    // intitulé sur deux lignes (« MODALITÉS D'ÉVALUATION » / « DES ACQUIS DE FORMATION ») : la seconde ligne complète la rubrique
    if (g === "caps" && cur && !cur.value && cur.lines.length === 0 && cur.key !== "ignore") continue;
    if (g === "caps" || g === "colon" && cur && ["objectives", "audience", "title", "prereq", "duration", "ignore"].includes(cur.key)) { cur = { key: "ignore", value: "", lines: [] }; blocks.push(cur); continue; }
    if (cur) cur.lines.push(raw); else head.push(raw);
  }
  // titre : rubrique « Intitulé » ou première ligne parlante avant toute rubrique
  const tb = blocks.find((b) => b.key === "title");
  draft.title = clean(tb?.value || tb?.lines.find((l) => clean(l)) || head.map(clean).find((l) => l.length >= 6 && l.length <= 140 && !GENERIC_TITLE.test(fold(l)) && !l.includes("\t") && /\S\s+\S/.test(l)) || "");
  // texte d'une rubrique : les retours à la ligne du document (ligne suivante en minuscule) sont recollés
  const textOf = (b: Block) => clean([b.value, ...b.lines.map((l) => l.replace(/\t/g, " : "))].filter((x) => clean(x)).join("\n").replace(/\n+/g, "\n")).replace(/ ?\n ?/g, "\n").replace(/([^.:;!?])\n(?=[a-zà-ÿœ(])/g, "$1 ");
  for (const b of blocks) {
    const t = textOf(b);
    switch (b.key) {
      case "title": case "ignore": break;
      case "audience": if (t && !draft.audience) draft.audience = t.split("\n").map(stripBullet).join(" "); break;
      case "prereq":
        if (/^(?:aucun|pas de|sans)\b/.test(fold(stripBullet(t)))) draft.noPrerequisites = true; else if (t) draft.offer.prerequisites ??= t;
        break;
      case "duration":
        if (t) { draft.offer.durationText ??= t; draft.announcedMin ??= parseDuration(t); }
        break;
      case "objectives": draft.objectives.push(...parseObjectives(b.lines, b.value)); break;
      case "plan": {
        // un programme résumé suivi d'un « Programme détaillé » : seul le détaillé est repris
        const detailed = blocks.filter((x) => x.key === "plan" && /detaille|developpe/.test(x.label ?? ""));
        if (detailed.length && !detailed.includes(b)) break;
        draft.sequences.push(...parsePlan(b.value ? [b.value, ...b.lines] : b.lines));
        break;
      }
      case "updatedOn": { const u = parseUpdated(t); if (u) draft.updatedOn = u; break; }
      case "handicap": case "contact": if (t) draft.org[b.key] ??= t; break;
      default: if (t) draft.offer[b.key] ??= t;
    }
  }
  // public écrit en phrase en tête du document (« Ce module s'adresse à toute personne chargée de… »)
  if (!draft.audience) {
    const pool = [...head, ...blocks.filter((b) => b.key === "ignore" || b.key === "title").flatMap((b) => b.lines)].map(clean);
    const k = pool.findIndex((l) => /s'adresse a|destinee? a|concerne (?:les|toute)/.test(fold(l)));
    if (k >= 0) { let t = pool[k]!; for (let j = k + 1; j < pool.length && /^[a-zà-ÿœ]/.test(pool[j]!) && t.length < 400; j++) t += ` ${pool[j]}`; draft.audience = t; }
  }
  // un document sans rubrique « Programme » mais avec des séquences reconnaissables (syllabus en tableau) : le plan est cherché partout hors rubriques connues
  if (draft.sequences.length === 0) {
    const loose = [...head, ...blocks.filter((b) => b.key === "ignore").flatMap((b) => b.lines)].filter((l) => l.includes("\t") || isSeqLine(clean(l)));
    if (loose.length >= 2) draft.sequences = parsePlan(loose);
  }
  return draft;
}

/* ---------- Bilan pour la relecture ---------- */
export function draftTotals(d: ProgrammeDraft) {
  const acts = d.sequences.flatMap((s) => s.activities);
  const found = acts.reduce((n, a) => n + (a.durationMin ?? 0), 0);
  return { activities: acts.length, found, missing: acts.filter((a) => a.durationMin === null).length, announced: d.announcedMin };
}
/** Répartit à parts égales (par 5 minutes, le reste sur la dernière) la durée annoncée d'une séquence entre ses activités sans durée : sur demande du concepteur seulement. */
export function spreadSequence(s: DraftSequence): DraftSequence {
  if (s.announcedMin === null) return s;
  const known = s.activities.reduce((n, a) => n + (a.durationMin ?? 0), 0);
  const empty = s.activities.filter((a) => a.durationMin === null);
  const left = s.announcedMin - known;
  if (!empty.length || left <= 0) return s;
  const each = Math.floor(left / empty.length / 5) * 5;
  let k = 0;
  return { ...s, activities: s.activities.map((a) => (a.durationMin !== null ? a : { ...a, durationMin: ++k === empty.length ? left - each * (empty.length - 1) : each })) };
}

/* ---------- Création du projet ---------- */
export interface DraftSelection { objectives: boolean[]; sequences: boolean[]; offer: boolean; source?: string; date?: string }
/** Crée le projet (version de référence) à partir du brouillon relu. Ce qui est décoché n'est pas repris. */
export function draftToProject(d: ProgrammeDraft, sel: DraftSelection, makeId?: (p: string) => string): ProjectData {
  let p = createProject({ title: d.title.trim() || "Formation importée", ...(d.audience ? { audience: d.audience } : {}) }, makeId);
  const ok = <T extends { ok: boolean }>(r: T) => { if (!r.ok) throw new Error((r as unknown as { reason: string }).reason); return r as T & { ok: true; data: ProjectData; id?: string }; };
  d.objectives.forEach((o, i) => { if (sel.objectives[i] !== false) p = ok(addObjective(p, o.label, [], makeId?.("o"))).data; });
  d.sequences.forEach((s, i) => {
    if (sel.sequences[i] === false) return;
    const rs = ok(addSequence(p, s.title, makeId?.("s"))); p = rs.data;
    for (const a of s.activities) {
      const ra = ok(addActivity(p, rs.id!, a.title, makeId?.("a"))); p = ra.data;
      if (a.durationMin !== null || a.format) p = ok(updateActivity(p, ra.id!, { ...(a.durationMin !== null ? { durationMin: a.durationMin } : {}), ...(a.format ? { format: a.format } : {}) })).data;
    }
  });
  if (d.announcedMin !== null) p.project.durationTargetMin = d.announcedMin;
  if (sel.offer) {
    const offer: Offer = { ...(d.noPrerequisites ? { noPrerequisites: true } : {}), ...d.offer, ...(d.updatedOn ? { updatedOn: d.updatedOn } : {}) };
    if (Object.keys(offer).length) p.project.offer = offer;
  }
  if (sel.source) p.project.internalNote = `Créé à partir du document « ${sel.source} »${sel.date ? ` le ${sel.date}` : ""} (document non conservé).`;
  return p;
}
