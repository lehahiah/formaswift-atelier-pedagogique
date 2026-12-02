/**
 * Import d'un référentiel (G2-27, étape 1) : repère, dans un texte collé, les compétences, les verbes d'action (objectifs) et les critères de réussite,
 * puis ajoute à un projet ce que la personne a retenu. Règles locales et prévisibles, sans IA ni envoi du texte ; le résultat est toujours à relire.
 * Rien n'est supprimé ni remplacé ; le texte collé n'est pas conservé (seules les lignes retenues le sont, avec le nom du référentiel).
 * Domaine pur : aucune dépendance à Next ni à React.
 */
import type { ProjectData } from "./schema.ts";
import { addNode, type OpResult } from "./mindmap/model.ts";
import { addObjective } from "./objectives.ts";
import { addAssessment, addCriterion, setAssessmentObjective } from "./scenario.ts";
import { BLOOM_LEVELS, findVerb } from "./bloom.ts";
import { NON_OBSERVABLE_VERBS } from "./objectives.ts";

export const MAX_REFERENTIEL_CHARS = 60000;
export interface RefComp { key: number; parent: number | null; depth: number; text: string; source: string }
export interface RefObjective { text: string; source: string; under: number | null; level: string | null; warn?: string }
/** `of` : rang (dans `objectives`) de la compétence à laquelle le critère appartient, quand le document le dit (REAC : critères de performance d'une fiche compétence). */
export interface RefCriterion { text: string; source: string; of?: number | null }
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
/** REAC du ministère du Travail : liste des activités types et des compétences, fiches compétence, rubriques à ignorer. */
const AT_LIST = /^liste des activit[ée]s types\b/i;
const CP_LIST = /^liste des comp[ée]tences professionnelles\b/i;
const TRANSV = /^comp[ée]tences transversales\b/i;
const FICHE_AT = /^fiches? activit[ée]s? types?\b/i;
const FICHE_CP = /^fiches? comp[ée]tences? professionnelles?\b/i;
const FICHE_TRANSV = /^fiches? (?:des )?comp[ée]tences? transversales?\b/i;
const GLOSSARY = /^(?:glossaire|reproduction interdite)\b/i;
const SKIP_HEAD = /^(?:description de la comp[ée]tence|contexte\(?s?\)?\s+professionnel|savoirs?\b|savoir-faire|informations? compl[ée]mentaires|d[ée]finition,? description|fiche emploi type|glossaire|reproduction interdite)/i;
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
  let openList: number | null = null;
  // REAC : liste des activités types (« 1. Titre » puis ses compétences), fiche compétence dont le titre suit, critères de performance de cette compétence
  let listMode = false, awaitCP = false, titleBuf = "", inGloss = false;
  let currentAT: number | null = null, currentCP: number | null = null;
  const findComp = (t: string) => out.competencies.find((c) => c.depth === 1 && c.text.toLowerCase() === cap(clean(t)).toLowerCase())?.key ?? null;
  const objKey = (t: string) => t.toLowerCase().replace(/[^a-zà-ÿœ0-9]+/g, " ").trim().slice(0, 50); // objectif terminé par « : » : les puces qui suivent le complètent (« en s'appuyant sur : - … - … »)
  const actNode = new Map<string, number>();
  // dans un référentiel d'activités, les « C1.1 Verbe … » sont des compétences à atteindre (objectifs) rattachées à leur activité, et non des titres pour la carte
  const hasActivities = /^(?:activit[ée]\s*(?:n[°o]\s*)?\d+|A\d+\.\d+)[\s.:]/im.test(text);
  const seen = { o: new Set<string>(), c: new Set<string>(), k: new Set<string>() };
  const addCrit = (raw: string, source: string) => {
    const t = cap(clean(raw)); const ck = `${currentCP ?? ""}|${t.toLowerCase()}`; if (t.length < 4 || seen.c.has(ck)) return;
    seen.c.add(ck); out.criteria.push({ text: t, source: clip(source), ...(currentCP !== null ? { of: currentCP } : {}) });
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
    const t = clean(raw.replace(BULLET, "")); const w = t.split(/\s+/); const f = w[0]!.toLowerCase().replace(/[,;:.]+$/, "");
    if (INFINITIVE.test(f) || findVerb(f)) addObj(t, source, f, w);
  };
  const allLines = text.slice(0, MAX_REFERENTIEL_CHARS).split(/\r?\n/).map((l) => l.trim());
  const nextLine = (i: number) => { for (let k = i + 1; k < allLines.length; k++) if (allLines[k]) return allLines[k]!; return ""; };
  for (let li = 0; li < allLines.length; li++) {
    const line = allLines[li]!; if (!line) continue;
    if (/\.{5,}\s*\d+\s*$/.test(line)) continue; // ligne de sommaire (« Fiche compétence ........ 15 »)
    const bullet = BULLET.test(line);
    const body = bullet ? line.replace(BULLET, "").trim() : line;
    // ——— REAC ———
    // glossaire et mentions de fin : ignorés jusqu'à la section suivante (leur entrée « Critère de performance » n'ouvre pas une liste de critères)
    if (GLOSSARY.test(line) && line.length < 60) { inGloss = true; continue; }
    if (inGloss) { if (FICHE_CP.test(line) || AT_LIST.test(line) || (REF_HEAD.test(line) && line.length < 160) || RNCP_BLOC.test(line)) inGloss = false; else continue; }
    if (FICHE_TRANSV.test(line) && line.length < 80) { listMode = false; awaitCP = false; inMod = true; inCrit = false; inSec = false; currentCP = null; currentAT = findComp("Compétences transversales") ?? currentAT; continue; }
    if (AT_LIST.test(line) || CP_LIST.test(line)) { listMode = true; awaitCP = false; inSec = false; inCrit = false; inMod = false; if (AT_LIST.test(line)) currentAT = null; openList = null; continue; }
    if (TRANSV.test(line) && line.length < 80) {
      inCrit = false;
      // les compétences transversales listées ensuite vont sous un même nœud de la carte
      const k = findComp("Compétences transversales");
      if (k !== null) currentAT = k; else { currentAT = out.competencies.length; addComp(1, "Compétences transversales", line, null); }
      listMode = true; inMod = false;
      continue;
    }
    if (FICHE_CP.test(line) && line.length < 60) { listMode = false; awaitCP = true; titleBuf = ""; inMod = true; inCrit = false; inSec = false; currentCP = null; continue; }
    if (FICHE_AT.test(line) && line.length < 60) { listMode = false; awaitCP = false; inMod = true; inCrit = false; inSec = false; continue; }
    if (awaitCP) {
      if (/^n[°o]\s*\d+$/i.test(line)) continue;
      if (!SKIP_HEAD.test(line) && !CRIT_COLUMN.test(line) && titleBuf.length < 300) { titleBuf += ` ${line}`; continue; }
      awaitCP = false;
      const t = cap(clean(titleBuf.split(PURPOSE)[0]!));
      if (t) {
        const found = out.objectives.findIndex((o) => objKey(o.text) === objKey(t));
        if (found >= 0) currentCP = found;
        else { const w = t.split(/\s+/); addObj(t, titleBuf.trim(), w[0]!.toLowerCase().replace(/[,;:.]+$/, ""), w, null); currentCP = out.objectives.length - 1; }
      }
    }
    // la ligne qui précède « Description de la compétence » est le titre d'une compétence (fiche compétence, fiche des compétences transversales)
    if (!awaitCP && /^description de la comp[ée]tence/i.test(nextLine(li)) && !SKIP_HEAD.test(line) && line.length < 200) {
      const t = cap(clean(line.split(PURPOSE)[0]!));
      const found = out.objectives.findIndex((o) => objKey(o.text) === objKey(t));
      if (found >= 0) currentCP = found;
      else { const w = t.split(/\s+/); addObj(t, line, w[0]!.toLowerCase().replace(/[,;:.]+$/, ""), w, currentAT); currentCP = out.objectives.length - 1; }
      inCrit = false; listMode = false; continue;
    }
    if (SKIP_HEAD.test(line) && line.length < 120) { inMod = true; inCrit = false; inSec = false; listMode = false; continue; }
    if (listMode) {
      const at = line.match(/^(\d+)\.\s+(.+)$/);
      if (at) { const k = findComp(at[2]!); if (k !== null) currentAT = k; else { currentAT = out.competencies.length; addComp(1, at[2]!, line, null); } listMode = true; continue; }
      const w = line.split(/\s+/); const f = w[0]!.toLowerCase().replace(/[,;:.]+$/, "");
      if (INFINITIVE.test(f) || findVerb(f)) { addObj(line, line, f, w, currentAT); continue; }
      listMode = false;
    }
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
      if (c && hasActivities) { inMod = false; inCrit = false; inSec = false; const w = c[2]!.split(/\s+/); addObj(c[2]!, line, w[0]!.toLowerCase().replace(/[,;:.]+$/, ""), w, actNode.get(c[1]!.split(".")[0]!) ?? lastComp); continue; }
      if (c) { addComp(Math.max((c[1]!.match(/\./g) ?? []).length + 1, blocSeen ? 2 : 1), c[2]!, line); continue; }
    }
    if (inMod) continue;
    if (inCrit) {
      // critères de performance d'une fiche compétence (REAC) : une phrase par critère ; deux phrases recollées par la mise en page sont séparées
      const parts = currentCP !== null ? body.split(/(?<=[a-zà-ÿœ)»]\.)\s+(?=[A-ZÀ-ÝŒ])/) : [body];
      for (const part of parts) addCrit(part, body);
      continue;
    }
    if (inSec) { addSec(body, body); continue; }
    const words = body.split(/\s+/); const first = words[0]!.toLowerCase().replace(/[,;:.]+$/, "");
    if (!(bullet ? INFINITIVE.test(first) : !!findVerb(first))) continue;
    addObj(body, body, first, words);
  }
  // un « objectif » identique au titre d'un élément de la carte (activité type citée en puce ailleurs dans le document) n'en est pas un
  const titles = new Set(out.competencies.map((c) => objKey(c.text)));
  const keepIdx = out.objectives.map((o) => !titles.has(objKey(o.text)));
  if (keepIdx.some((k) => !k)) {
    const newIdx = new Map<number, number>(); let n = 0;
    keepIdx.forEach((k, i) => { if (k) newIdx.set(i, n++); });
    out.objectives = out.objectives.filter((_, i) => keepIdx[i]);
    out.criteria = out.criteria.map((c) => (c.of === undefined || c.of === null ? c : { ...c, of: newIdx.get(c.of) ?? null }));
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
  const objId = new Map<number, string>(); // rang dans sel.objectives → identifiant de l'objectif ajouté
  for (const [i, o] of sel.objectives.entries()) {
    if (!o.keep || !o.text.trim()) continue;
    const r = addObjective(cur, o.text, nodeFor(o.under)); if (!r.ok) return r; cur = r.data; objId.set(i, r.id!);
  }
  // critères d'une compétence connue : une évaluation par compétence, reliée à son objectif ; les autres : une évaluation commune, à rattacher
  const groups = new Map<string | null, string[]>();
  for (const c of crits) { const oid = c.of !== undefined && c.of !== null ? objId.get(c.of) ?? null : null; (groups.get(oid) ?? groups.set(oid, []).get(oid)!).push(c.text); }
  for (const [oid, texts] of groups) {
    const e = addAssessment(cur, null); if (!e.ok) return e; cur = e.data;
    if (oid) { const l = setAssessmentObjective(cur, e.id!, oid, true); if (!l.ok) return l; cur = l.data; }
    for (const t of texts) { const r = addCriterion(cur, e.id!, t); if (!r.ok) return r; cur = r.data; }
  }
  const note = `Importé du référentiel « ${title} » le ${date} : ${comps.length} compétence(s), ${objs.length} objectif(s), ${crits.length} critère(s).`;
  cur = structuredClone(cur);
  cur.project.internalNote = cur.project.internalNote ? `${cur.project.internalNote}\n${note}` : note;
  return { ok: true, data: cur, counts: { competencies: comps.length, objectives: objs.length, criteria: crits.length } };
}
