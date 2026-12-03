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

/** Une page : les cellules (rectangles qui contiennent du texte) donnent les rangées du tableau ; le reste est lu ligne par ligne. */
function pageLines(p: PdfPage): { y: number; text: string }[] {
  const items = p.items.filter((i) => i.str.trim());
  const boxes = (p.boxes ?? []).filter((b) => b.x1 - b.x0 > 4 && b.y1 - b.y0 > 4);
  const used = new Set<PdfItem>();
  const cells: { b: PdfBox; text: string }[] = [];
  // les plus petites cellules d'abord : un cadre de page qui englobe tout ne doit pas absorber le texte
  for (const b of [...boxes].sort((a, c) => (a.x1 - a.x0) * (a.y1 - a.y0) - (c.x1 - c.x0) * (c.y1 - c.y0))) {
    if (p.width && b.x1 - b.x0 > p.width * 0.9) continue;
    const mine = items.filter((it) => !used.has(it) && inBox(b, it));
    if (!mine.length) continue;
    mine.forEach((it) => used.add(it));
    cells.push({ b, text: rows(mine).map(lineText).join(" ").replace(/\t/g, " ").replace(/\s+/g, " ").trim() });
  }
  const out: { y: number; text: string }[] = [];
  // rangées : cellules dont le haut est au même niveau (à 3 points près), lues de gauche à droite
  const sorted = cells.sort((a, c) => a.b.y0 - c.b.y0 || a.b.x0 - c.b.x0);
  const bands: { y: number; cells: typeof cells }[] = [];
  for (const c of sorted) {
    const band = bands.find((r) => Math.abs(r.y - c.b.y0) <= 3);
    if (band) band.cells.push(c); else bands.push({ y: c.b.y0, cells: [c] });
  }
  for (const band of bands) out.push({ y: band.y, text: band.cells.sort((a, c) => a.b.x0 - c.b.x0).map((c) => c.text).join("\t") });
  const free = rows(items.filter((it) => !used.has(it))).map((r) => ({ y: r.y, h: r.h, cells: lineCells(r) }));
  for (const l of mergeWrappedRows(free)) out.push({ y: l.y - l.h, text: l.cells.map((c) => c.text).join("\t").replace(/^ +| +$/g, "") });
  return out.sort((a, b) => a.y - b.y);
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
