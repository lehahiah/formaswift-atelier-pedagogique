/**
 * Import d'un référentiel (G2-27, étape 1) : repère, dans un texte collé, les compétences, les verbes d'action (objectifs) et les critères de réussite,
 * puis ajoute à un projet ce que la personne a retenu. Règles locales et prévisibles, sans IA ni envoi du texte ; le résultat est toujours à relire.
 * Rien n'est supprimé ni remplacé ; le texte collé n'est pas conservé (seules les lignes retenues le sont, avec le nom du référentiel).
 * Domaine pur : aucune dépendance à Next ni à React.
 */
import type { ProjectData } from "./schema.ts";
import { addNode, type OpResult } from "./mindmap/model.ts";
import { addObjective } from "./objectives.ts";
import { addAssessment, addCriterion } from "./scenario.ts";
import { BLOOM_LEVELS, findVerb } from "./bloom.ts";
import { NON_OBSERVABLE_VERBS } from "./objectives.ts";

export const MAX_REFERENTIEL_CHARS = 60000;
export interface RefComp { key: number; parent: number | null; depth: number; text: string; source: string }
export interface RefObjective { text: string; source: string; under: number | null; level: string | null; warn?: string }
export interface RefCriterion { text: string; source: string }
export interface Extraction { competencies: RefComp[]; objectives: RefObjective[]; criteria: RefCriterion[] }
export type Kept<T> = T & { keep: boolean };
export interface Selection { competencies: Kept<RefComp>[]; objectives: Kept<RefObjective>[]; criteria: Kept<RefCriterion>[] }

const BULLET = /^(?:[-•*–·▪]|\d+[.)]|[a-z][.)])\s+/i;
const CRIT_HEAD = /^crit[èe]res?\b[^:]*:\s*(.*)$/i;
/** En-tête de colonne ou de rubrique « Critères d'évaluation » sans deux-points (texte d'un tableau). */
const CRIT_COLUMN = /^crit[èe]res?\b.{0,40}$/i;
/** Rubrique qui liste des compétences : « Compétences attestées : », « Capacités visées », ou l'en-tête de colonne « Compétences ». */
const SEC_COMP = /^(?:comp[ée]tences?|capacit[ée]s?)\s+(?:attest[ée]e?s?|vis[ée]e?s?|[ée]valu[ée]e?s?|professionnelle?s?)\b\s*:?\s*(.*)$/i;
const SEC_COMP_COLUMN = /^(?:(?:liste\s+(?:des?\s+)?)?comp[ée]tences?|capacit[ée]s?)\s*:?$/i;
/** « Activité N° 2 : titre » et « A2.1 titre » (référentiel d'activités) ; « Référentiel de compétences … » et « Modalités d'évaluation » (en-têtes de colonnes). */
const ACT = /^activit[ée]\s*(?:n[°o]\s*)?(\d+)\s*[:\-–.]?\s*(.+)$/i;
/** Bloc d'une fiche RNCP ou RS : « RNCP39108BC01 - Concevoir et piloter un projet ». */
const RNCP_BLOC = /^(?:RNCP|RS)\d+BC(\d+)\s*[-–:]\s*(.+)$/i;
const ACODE = /^A(\d+(?:\.\d+)*)\s+(.+)$/;
const REF_HEAD = /^r[ée]f[ée]?r?entiels?\b/i; // tolère une lettre oubliée (« RÉFÉENTIEL ») : vu dans un vrai référentiel
const MOD_HEAD = /^modalit[ée]s?\b.{0,40}$/i;
/** Consigne d'une épreuve (« Mise en situation professionnelle : », « … le candidat devra : ») : ce qui suit décrit des tâches d'évaluation, pas des objectifs. */
const TASK_INTRO = /^(?:mise en situation|[ée]tude de cas|cas pratique|soutenance|dossier (?:de|professionnel)|[ée]preuve)\b|\ble candidat (?:devra|doit)\b/i;
const PURPOSE = /\s*,?\s+afin\s+(?:de\s|d['’])/i;
const BLOC = /^bloc\b(?:\s+de\s+comp[ée]tences?)?\s*\d+\s*[:\-–.]?\s*(.*)$/i; // un numéro est exigé : « Blocs de compétences » seul est un intitulé, pas un bloc
const CODE = /^(?:comp[ée]tence|c)\s*(\d+(?:\.\d+)*)\s*[:\-–.]?\s+(.+)$/i;
const INFINITIVE = /^[a-zàâçéèêëîïôûùüÿœ'’-]+(?:er|ir|re|oir)$/;
const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const clip = (s: string) => (s.length > 160 ? `${s.slice(0, 159)}…` : s);
const clean = (s: string) => s.replace(/\s+/g, " ").replace(/[;,.\s]+$/g, "").trim();

export function extractReferentiel(text: string): Extraction {
  const out: Extraction = { competencies: [], objectives: [], criteria: [] };
  const stack: RefComp[] = [];
  let inCrit = false, inSec = false, inMod = false, blocSeen = false, lastComp: number | null = null;
  let openList: number | null = null; // objectif terminé par « : » : les puces qui suivent le complètent (« en s'appuyant sur : - … - … »)
  const actNode = new Map<string, number>();
  // dans un référentiel d'activités, les « C1.1 Verbe … » sont des compétences à atteindre (objectifs) rattachées à leur activité, et non des titres pour la carte
  const hasActivities = /^(?:activit[ée]\s*(?:n[°o]\s*)?\d+|A\d+\.\d+)[\s.:]/im.test(text);
  const seen = { o: new Set<string>(), c: new Set<string>(), k: new Set<string>() };
  const addCrit = (raw: string, source: string) => {
    const t = cap(clean(raw)); if (t.length < 4 || seen.c.has(t.toLowerCase())) return;
    seen.c.add(t.toLowerCase()); out.criteria.push({ text: t, source: clip(source) });
  };
  const addComp = (depth: number, raw: string, source: string, forcedParent?: number | null) => {
    const t = cap(clean(raw)); if (t.length < 3 || seen.k.has(`${depth}|${t.toLowerCase()}`)) return;
    seen.k.add(`${depth}|${t.toLowerCase()}`);
    while (stack.length && stack[stack.length - 1]!.depth >= depth) stack.pop();
    const c: RefComp = { key: out.competencies.length, parent: forcedParent !== undefined ? forcedParent : stack.length ? stack[stack.length - 1]!.key : null, depth, text: t, source: clip(source) };
    out.competencies.push(c); stack.push(c); lastComp = c.key; inCrit = false; inSec = false; inMod = false;
  };
  const addObj = (label0: string, source: string, first: string, verbWords: string[], under: number | null = lastComp) => {
    let label = label0, warn: string | undefined, verb = first;
    if (first === "savoir" && verbWords[1] && INFINITIVE.test(verbWords[1].toLowerCase())) { label = verbWords.slice(1).join(" "); verb = verbWords[1].toLowerCase(); warn = "Le verbe « savoir » a été retiré : vérifiez que le verbe qui suit se constate."; }
    else if (NON_OBSERVABLE_VERBS.includes(first)) warn = `Le verbe « ${first} » est peu observable : choisissez un verbe qu'on peut constater.`;
    label = cap(clean(label.split(PURPOSE)[0]!)); if (label.length < 5) return;
    // la même compétence revue plus loin (dans son bloc, parfois avec du texte d'une colonne voisine collé à la fin) : reconnue à ses 50 premiers caractères,
    // on garde la version déjà relevée et on la rattache au bloc
    const key = (t: string) => t.toLowerCase().replace(/\s+/g, " ").slice(0, 50);
    const twin = label.length >= 50 ? out.objectives.find((o) => key(o.text) === key(label)) : out.objectives.find((o) => o.text.toLowerCase() === label.toLowerCase());
    if (twin) { if (twin.under === null && under !== null) twin.under = under; return; }
    seen.o.add(label.toLowerCase());
    const v = findVerb(verb);
    if (/:\s*$/.test(label0.split(PURPOSE)[0]!)) openList = out.objectives.length;
    out.objectives.push({ text: label, source: clip(source), under, level: v ? `Marche ${v.level} · ${BLOOM_LEVELS[v.level - 1]!.name}` : warn ? "Verbe peu observable" : "Verbe absent de la liste de Bloom", ...(warn ? { warn } : {}) });
  };
  /** Élément d'une rubrique « compétences attestées » : un verbe d'action en tête, la finalité (« afin de … ») est écartée de l'objectif. */
  const addSec = (raw: string, source: string) => {
    const t = clean(raw.replace(BULLET, "")); const w = t.split(/\s+/); const f = w[0]!.toLowerCase();
    if (INFINITIVE.test(f) || findVerb(f)) addObj(t, source, f, w);
  };
  for (const rawLine of text.slice(0, MAX_REFERENTIEL_CHARS).split(/\r?\n/)) {
    const line = rawLine.trim(); if (!line) continue;
    const bullet = BULLET.test(line);
    const body = bullet ? line.replace(BULLET, "").trim() : line;
    if (bullet && openList !== null && !inMod && !inCrit) {
      const o = out.objectives[openList]!; o.text = `${o.text.replace(/\s*:$/, " :")}${o.text.endsWith(":") ? " " : ", "}${clean(body)}`; continue;
    }
    openList = null;
    const ch = !bullet ? (line.match(CRIT_HEAD) ?? (CRIT_COLUMN.test(line) ? ([line, ""] as RegExpMatchArray) : null)) : null;
    if (ch) { inCrit = true; inSec = false; inMod = false; for (const part of (ch[1] ?? "").split(";")) addCrit(part, line); continue; }
    if (!bullet) {
      const sc = line.match(SEC_COMP) ?? (SEC_COMP_COLUMN.test(line) ? ([line, ""] as RegExpMatchArray) : null);
      if (sc) { inSec = true; inCrit = false; inMod = false; if ((sc[1] ?? "").trim()) addSec(sc[1]!, line); continue; }
      if (/\bliste\s+(?:des?\s+)?comp[ée]tences\b/i.test(line) && line.length < 80) { inSec = true; inCrit = false; inMod = false; continue; } // en-tête de colonne, même mêlé à « Modalités d'évaluation »
      if (REF_HEAD.test(line) && line.length < 160) { inSec = false; inCrit = false; inMod = false; continue; }
      if (MOD_HEAD.test(line) || TASK_INTRO.test(line)) { inMod = true; inSec = false; inCrit = false; continue; } // colonne ou rubrique des modalités : tâches d'évaluation, pas des objectifs
      if (!inMod && /:$/.test(line) && line.length < 90 && !BLOC.test(line) && !CODE.test(line)) { inSec = false; inCrit = false; continue; } // autre rubrique : la liste s'arrête
      const rb = line.match(RNCP_BLOC);
      if (rb) { addComp(1, rb[2]!, line, null); inSec = true; continue; } // un bloc RNCP liste ses compétences
      const act = line.match(ACT);
      if (act) { const k = out.competencies.length; addComp(1, act[2]!, line, null); actNode.set(act[1]!, k); continue; }
      const ac = line.match(ACODE);
      if (ac && ac[1]!.includes(".")) { addComp(2, ac[2]!, line, actNode.get(ac[1]!.split(".")[0]!) ?? null); continue; }
    }
    if (!bullet) {
      const b = line.match(BLOC);
      if (b && b[1]) { blocSeen = true; addComp(1, b[1], line); continue; }
      const c = line.match(CODE);
      if (c && hasActivities) { inMod = false; inCrit = false; inSec = false; const w = c[2]!.split(/\s+/); addObj(c[2]!, line, w[0]!.toLowerCase(), w, actNode.get(c[1]!.split(".")[0]!) ?? lastComp); continue; }
      if (c) { addComp(Math.max((c[1]!.match(/\./g) ?? []).length + 1, blocSeen ? 2 : 1), c[2]!, line); continue; }
    }
    if (inMod) continue;
    if (inCrit) { addCrit(body, body); continue; }
    if (inSec) { addSec(body, body); continue; }
    const words = body.split(/\s+/); const first = words[0]!.toLowerCase();
    if (!(bullet ? INFINITIVE.test(first) : !!findVerb(first))) continue;
    addObj(body, body, first, words);
  }
  return out;
}

export const keepAll = (e: Extraction): Selection => ({
  competencies: e.competencies.map((x) => ({ ...x, keep: true })),
  objectives: e.objectives.map((x) => ({ ...x, keep: true })),
  criteria: e.criteria.map((x) => ({ ...x, keep: true })),
});

export interface ImportCounts { competencies: number; objectives: number; criteria: number }
/**
 * Ajoute au projet les éléments retenus : un nœud « Référentiel : nom » portant les compétences (hiérarchie conservée), les objectifs (reliés à leur compétence),
 * et une évaluation sans activité portant les critères. Rien n'est modifié ni supprimé ; la source tient en une ligne de la note interne.
 */
export function importReferentiel(d: ProjectData, name: string, sel: Selection, date: string): OpResult & { counts?: ImportCounts } {
  const title = name.trim();
  if (!title) return { ok: false, reason: "Indiquez le nom du référentiel." };
  const comps = sel.competencies.filter((c) => c.keep && c.text.trim());
  const objs = sel.objectives.filter((o) => o.keep && o.text.trim());
  const crits = sel.criteria.filter((c) => c.keep && c.text.trim());
  if (comps.length + objs.length + crits.length === 0) return { ok: false, reason: "Rien n'est retenu." };
  let cur = d;
  const nodeOf = new Map<number, string>();
  let rootId: string | null = null;
  if (comps.length > 0 || objs.length > 0) {
    const r = addNode(cur, null, `Référentiel : ${title}`); if (!r.ok) return r;
    cur = r.data; rootId = r.id!;
    const all = new Map(sel.competencies.map((c) => [c.key, c]));
    const nearest = (k: number | null): string => { let p = k; while (p !== null) { const id = nodeOf.get(p); if (id) return id; p = all.get(p)?.parent ?? null; } return rootId!; };
    for (const c of comps) { const a = addNode(cur, nearest(c.parent), c.text); if (!a.ok) return a; cur = a.data; nodeOf.set(c.key, a.id!); }
  }
  const all = new Map(sel.competencies.map((c) => [c.key, c]));
  const nodeFor = (k: number | null): string[] => { let p = k; while (p !== null) { const id = nodeOf.get(p); if (id) return [id]; p = all.get(p)?.parent ?? null; } return rootId ? [rootId] : []; };
  for (const o of objs) { const r = addObjective(cur, o.text, nodeFor(o.under)); if (!r.ok) return r; cur = r.data; }
  if (crits.length > 0) {
    const e = addAssessment(cur, null); if (!e.ok) return e; cur = e.data;
    for (const c of crits) { const r = addCriterion(cur, e.id!, c.text); if (!r.ok) return r; cur = r.data; }
  }
  const note = `Importé du référentiel « ${title} » le ${date} : ${comps.length} compétence(s), ${objs.length} objectif(s), ${crits.length} critère(s).`;
  cur = structuredClone(cur);
  cur.project.internalNote = cur.project.internalNote ? `${cur.project.internalNote}\n${note}` : note;
  return { ok: true, data: cur, counts: { competencies: comps.length, objectives: objs.length, criteria: crits.length } };
}
