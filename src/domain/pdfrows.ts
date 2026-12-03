/**
 * Lecture d'un PDF « ligne par ligne » (G2-32) pour les programmes et les syllabus : contrairement au référentiel (lu colonne par colonne),
 * un plan de formation associe sur une même rangée l'activité, son format et sa durée ; cette association doit être conservée.
 * Sortie : une ligne de texte par ligne visuelle, les cellules d'une même rangée séparées par une tabulation.
 * Quand le PDF fournit les rectangles de ses cellules (export de Word ou d'Acrobat), une cellule sur plusieurs lignes est recollée.
 * Domaine pur : aucune dépendance au lecteur de PDF.
 */
import type { PdfBox, PdfItem, PdfPage } from "./pdftext.ts";

interface Row { y: number; h: number; items: PdfItem[] }
const mid = (it: PdfItem) => ({ x: it.x + it.w / 2, y: it.y - it.h / 2 });
const inBox = (b: PdfBox, it: PdfItem) => { const m = mid(it); return m.x >= b.x0 - 1 && m.x <= b.x1 + 1 && m.y >= b.y0 - 1 && m.y <= b.y1 + 1; };

/** Regroupe des fragments en lignes visuelles (même hauteur de base, à une demi-ligne près). */
function rows(items: PdfItem[]): Row[] {
  const out: Row[] = [];
  for (const it of [...items].filter((i) => i.str.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const r = out[out.length - 1];
    if (r && Math.abs(it.y - r.y) <= Math.max(it.h, r.h, 1) * 0.5) r.items.push(it); else out.push({ y: it.y, h: it.h || 10, items: [it] });
  }
  for (const r of out) r.items.sort((a, b) => a.x - b.x);
  return out;
}

/** Cellules d'une ligne : un écart d'au moins 1,2 hauteur de ligne sépare deux cellules, un petit écart est une espace. */
interface Cell { x: number; text: string }
function lineCells(r: Row): Cell[] {
  const cells: Cell[] = [];
  r.items.forEach((it, k) => {
    const p = k > 0 ? r.items[k - 1]! : null;
    const gap = p ? it.x - (p.x + p.w) : 0;
    if (!p || gap >= r.h * 1.2) { cells.push({ x: it.x, text: it.str }); return; }
    const c = cells[cells.length - 1]!;
    c.text += (gap > r.h * 0.12 || /\S$/.test(p.str) && /^\S/.test(it.str) && gap > 0.5 ? " " : "") + it.str;
  });
  return cells.map((c) => ({ x: c.x, text: c.text.replace(/[\u00a0 ]+/g, " ").trim() })).filter((c) => c.text);
}
const lineText = (r: Row) => lineCells(r).map((c) => c.text).join("\t");

/**
 * Tableau sans rectangles de cellules (PDF produit par un navigateur ou un traitement de texte autre que Word) : une cellule qui passe
 * à la ligne donne une ligne de plus. Dans un tableau (lignes à plusieurs cellules), l'écart entre deux lignes d'une même cellule est
 * nettement plus petit que l'écart entre deux rangées (marges des cellules) : ces lignes sont recollées à leur rangée, colonne par colonne.
 * Si tous les écarts sont semblables, rien n'est recollé.
 */
function mergeWrappedRows(lines: { y: number; h: number; cells: Cell[] }[]): { y: number; h: number; cells: Cell[] }[] {
  const out: typeof lines = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i]!.cells.length < 2) { out.push(lines[i]!); i++; continue; }
    // zone du tableau : à partir d'une ligne à plusieurs cellules, tant que les lignes restent proches (moins de 2,6 hauteurs de ligne)
    let j = i + 1;
    while (j < lines.length && lines[j]!.y - lines[j - 1]!.y < lines[j - 1]!.h * 2.6) j++;
    const zone = lines.slice(i, j);
    const gaps = zone.slice(1).map((l, k) => l.y - zone[k]!.y);
    const min = Math.min(...gaps), max = Math.max(...gaps);
    if (zone.length < 3 || max < min * 1.25) { out.push(...zone); i = j; continue; }
    const cols = zone[0]!.cells.map((c) => c.x);
    const colOf = (x: number) => { let k = 0; cols.forEach((cx, n) => { if (x >= cx - 3) k = n; }); return k; };
    let row: { y: number; h: number; parts: string[][] } | null = null;
    const flush = () => { if (row) out.push({ y: row.y, h: row.h, cells: row.parts.map((p, n) => ({ x: cols[n]!, text: p.join(" ") })) }); };
    zone.forEach((l, k) => {
      const wrapped = k > 0 && gaps[k - 1]! < min * 1.25 && max >= min * 1.25;
      if (!wrapped || !row) { flush(); row = { y: l.y, h: l.h, parts: cols.map(() => []) }; }
      for (const c of l.cells) row.parts[colOf(c.x)]!.push(c.text);
    });
    flush();
    i = j;
  }
  // une rangée recollée garde ses colonnes vides (tabulations) pour que la lecture du plan sache où est l'activité
  return out.map((l) => ({ ...l, cells: l.cells.filter((c, n, a) => c.text || a.slice(n + 1).some((d) => d.text)) }));
}

/**
 * Mise en page sur deux colonnes (plaquette : programme à gauche, informations pratiques à droite) : une gouttière verticale où
 * commence, ligne après ligne, la seconde colonne. On la reconnaît sur au moins 8 lignes et un quart de la page, dans le tiers central ;
 * ce n'est pas une colonne de page si les lignes ont souvent trois cellules ou plus, ou des durées (c'est alors un tableau),
 * ou si du texte la traverse souvent (paragraphes sur toute la largeur). Renvoie l'abscisse et l'étendue verticale de la gouttière.
 */
const DUR_CELL = /^\(?\s*(?:\d{1,3}(?:[.,]\d{1,2})?\s*(?:h|heures?)(?:\s*\d{2})?|\d{1,3}\s*(?:min(?:utes?)?|mn))\s*\)?$/i;
function pageGutter(p: PdfPage, items: PdfItem[]): { x: number; top: number; bottom: number } | null {
  const W = p.width;
  if (!W) return null;
  const rs = rows(items).map((r) => ({ r, cells: lineCells(r) }));
  if (rs.length < 8) return null;
  const bins = new Map<number, Set<number>>();
  rs.forEach(({ cells }, i) => cells.forEach((c, k) => {
    if (c.x > W * 0.3 && c.x < W * 0.8) {
      const b = Math.round(c.x / 8);
      for (const bb of [b - 1, b, b + 1]) { if (!bins.has(bb)) bins.set(bb, new Set()); bins.get(bb)!.add(i); }
    }
  }));
  let best: [number, Set<number>] | null = null;
  for (const e of bins) if (!best || e[1].size > best[1].size) best = e;
  if (!best || best[1].size < 8 || best[1].size < rs.length * 0.25) return null;
  const members = [...best[1]];
  const xs = members.flatMap((i) => rs[i]!.cells.filter((c) => Math.abs(c.x / 8 - best![0]) <= 1.5).map((c) => c.x));
  const x = Math.min(...xs);
  const top = Math.min(...members.map((i) => rs[i]!.r.y)), bottom = Math.max(...members.map((i) => rs[i]!.r.y));
  const inside = rs.filter(({ r }) => r.y >= top && r.y <= bottom);
  if (members.filter((i) => rs[i]!.cells.length >= 3).length > members.length * 0.3) return null;
  if (inside.filter(({ cells }) => cells.some((c) => DUR_CELL.test(c.text))).length >= 3) return null;
  const crossing = inside.filter(({ r }) => r.items.some((it) => it.x < x - 8 && it.x + it.w > x + 8)).length;
  if (crossing > inside.length * 0.15) return null;
  return { x, top, bottom };
}

/** Une page : les cellules (rectangles qui contiennent du texte) donnent les rangées du tableau ; le reste est lu ligne par ligne. */
function pageLines(p: PdfPage): { y: number; text: string }[] {
  const items = p.items.filter((i) => i.str.trim());
  const boxes = (p.boxes ?? []).filter((b) => b.x1 - b.x0 > 4 && b.y1 - b.y0 > 4);
  const used = new Set<PdfItem>();
  const cells: { b: PdfBox; text: string; lines: string[] }[] = [];
  // les plus petites cellules d'abord : un cadre de page qui englobe tout ne doit pas absorber le texte
  for (const b of [...boxes].sort((a, c) => (a.x1 - a.x0) * (a.y1 - a.y0) - (c.x1 - c.x0) * (c.y1 - c.y0))) {
    if (p.width && b.x1 - b.x0 > p.width * 0.9) continue;
    const mine = items.filter((it) => !used.has(it) && inBox(b, it));
    if (!mine.length) continue;
    mine.forEach((it) => used.add(it));
    cells.push({ b, text: rows(mine).map(lineText).join(" ").replace(/\t/g, " ").replace(/\s+/g, " ").trim(), lines: rows(mine).map(lineText) });
  }
  const free = items.filter((it) => !used.has(it));
  const g = pageGutter(p, free);
  // zones lues dans l'ordre : au-dessus de la gouttière, colonne de gauche, colonne de droite, en dessous (sans gouttière : une seule zone)
  const zoneOf = (x: number, y: number) => (!g ? 0 : y < g.top - 14 ? 0 : y > g.bottom + 14 ? 3 : x < g.x - 4 ? 1 : 2);
  const out: { z: number; y: number; text: string }[] = [];
  // rangées : cellules dont le haut est au même niveau (à 3 points près), lues de gauche à droite
  const sorted = cells.sort((a, c) => a.b.y0 - c.b.y0 || a.b.x0 - c.b.x0);
  const bands: { z: number; y: number; cells: typeof cells }[] = [];
  for (const c of sorted) {
    const z = zoneOf(c.b.x0, c.b.y0 + 8);
    const band = bands.find((r) => r.z === z && Math.abs(r.y - c.b.y0) <= 3);
    if (band) band.cells.push(c); else bands.push({ z, y: c.b.y0, cells: [c] });
  }
  for (const band of bands) {
    // un encadré seul sur sa rangée, de plusieurs lignes, n'est pas une cellule de tableau : ses lignes sont gardées
    if (band.cells.length === 1 && band.cells[0]!.lines.length >= 3) { band.cells[0]!.lines.forEach((t, k) => out.push({ z: band.z, y: band.y + k * 0.01, text: t })); continue; }
    out.push({ z: band.z, y: band.y, text: band.cells.sort((a, c) => a.b.x0 - c.b.x0).map((c) => c.text).join("\t") });
  }
  for (const z of [0, 1, 2, 3]) {
    const mine = free.filter((it) => zoneOf(it.x, it.y) === z);
    const lines = rows(mine).map((r) => ({ y: r.y, h: r.h, cells: lineCells(r) }));
    for (const l of mergeWrappedRows(lines)) out.push({ z, y: l.y - l.h, text: l.cells.map((c) => c.text).join("\t").replace(/^ +| +$/g, "") });
  }
  return out.sort((a, b) => a.z - b.z || a.y - b.y).map(({ y, text }) => ({ y, text }));
}

/** Texte d'un document PDF en lignes ; en-têtes et pieds de page répétés (même texte, chiffres mis à part, dans les marges d'au moins 3 pages) retirés. */
export function pdfRowsText(pages: PdfPage[]): string {
  const per = pages.map(pageLines);
  const norm = (t: string) => t.replace(/\d+/g, "#").replace(/\s+/g, " ").trim().toLowerCase();
  // seules les lignes des marges (haut et bas de page, 8 % de la hauteur) peuvent être des en-têtes ou des pieds de page
  const margin = (p: PdfPage, y: number) => !p.height || y < p.height * 0.08 || y > p.height * 0.92;
  const count = new Map<string, number>();
  per.forEach((ls, i) => { for (const k of new Set(ls.filter((l) => margin(pages[i]!, l.y)).map((l) => norm(l.text)))) count.set(k, (count.get(k) ?? 0) + 1); });
  const repeated = (i: number, l: { y: number; text: string }) => pages.length >= 3 && margin(pages[i]!, l.y) && (count.get(norm(l.text)) ?? 0) >= Math.max(3, pages.length * 0.4);
  return per.map((ls, i) => ls.filter((l) => l.text && !repeated(i, l)).map((l) => l.text).join("\n")).join("\n");
}
