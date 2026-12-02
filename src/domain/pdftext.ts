/**
 * Reconstruction du texte d'un PDF (G2-27, étape 2) à partir des fragments de texte positionnés que fournit le lecteur de PDF.
 * Regroupe les fragments en lignes, les lignes en paragraphes (une phrase coupée en fin de ligne est recollée), et lit les tableaux
 * colonne par colonne (l'en-tête de colonne, puis le contenu de la colonne), faute de pouvoir deviner les traits du tableau.
 * Le résultat est un texte brut montré à la personne avant toute analyse. Domaine pur : aucune dépendance au lecteur de PDF.
 */
export interface PdfItem { str: string; x: number; y: number; w: number; h: number }
export interface PdfPage { items: PdfItem[] }

interface Cell { text: string; x0: number; x1: number; y: number; h: number }
interface Line { cells: Cell[]; y: number; h: number }

const BULLET = /^(?:[-•*–·▪]|\d+[.)]|[a-z][.)])\s+/i;
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : 0; };

function toRows(items: PdfItem[]): PdfItem[][] {
  const its = items.filter((i) => i.str.trim() !== "").sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: PdfItem[][] = [];
  for (const it of its) {
    const row = rows[rows.length - 1];
    const ref = row ? median(row.map((r) => r.y)) : 0;
    if (row && Math.abs(it.y - ref) <= Math.max(it.h, 1) * 0.5) row.push(it); else rows.push([it]);
  }
  for (const r of rows) r.sort((a, b) => a.x - b.x);
  return rows;
}

/** Cellules d'une ligne : un écart large sépare deux cellules ; si les colonnes sont connues, un écart moyen à un début de colonne les sépare aussi. */
function toLine(row: PdfItem[], bands: number[] = [], tol = 0): Line {
  const h = median(row.map((r) => r.h)) || 10;
  const cells: Cell[] = [];
  for (const it of row) {
    const c = cells[cells.length - 1];
    const gap = c ? it.x - c.x1 : 0;
    const atBand = bands.some((b, i) => i >= 1 && Math.abs(it.x - b) <= tol);
    if (c && gap <= h * 1.5 && !(atBand && gap >= h * 0.55)) { c.text += (gap > h * 0.12 ? " " : "") + it.str.trim(); c.x1 = Math.max(c.x1, it.x + it.w); }
    else cells.push({ text: it.str.trim(), x0: it.x, x1: it.x + it.w, y: it.y, h });
  }
  return { cells, y: median(row.map((r) => r.y)), h };
}

/** Débuts de colonnes : positions où commencent des cellules dans au moins deux lignes à plusieurs cellules. */
function bandStarts(lines: Line[]): number[] {
  const tol = Math.max(8, median(lines.map((l) => l.h)) * 0.9);
  const starts: { x: number; n: number }[] = [];
  for (const l of lines) if (l.cells.length >= 2) for (const c of l.cells) {
    const s = starts.find((b) => Math.abs(b.x - c.x0) <= tol);
    if (s) { s.x = (s.x * s.n + c.x0) / (s.n + 1); s.n++; } else starts.push({ x: c.x0, n: 1 });
  }
  const bands = starts.filter((s) => s.n >= 2).map((s) => s.x).sort((a, b) => a - b);
  return bands.length >= 2 ? bands : [];
}

export function layoutPdfText(pages: PdfPage[]): string {
  const out: string[] = [];
  for (const page of pages) {
    const rows = toRows(page.items);
    if (rows.length === 0) continue;
    const strict = rows.map((r) => toLine(r));
    const bands = bandStarts(strict);
    const tol = Math.max(8, median(strict.map((l) => l.h)) * 0.9);
    const lines = bands.length ? rows.map((r) => toLine(r, bands, tol)) : strict;
    const bandOf = (x: number) => { let k = -1; bands.forEach((b, i) => { if (x >= b - tol) k = i; }); return Math.max(k, 0); };
    const bandWidth = (i: number) => (i + 1 < bands.length ? bands[i + 1]! - bands[i]! : Infinity);
    const startsOnBand = (c: Cell) => bands.some((b) => Math.abs(b - c.x0) <= tol);
    const tabular = (l: Line) => bands.length > 0 && (l.cells.length >= 2 || (l.cells.length === 1 && startsOnBand(l.cells[0]!) && l.cells[0]!.x1 - l.cells[0]!.x0 < bandWidth(bandOf(l.cells[0]!.x0)) - tol));
    const isTab = lines.map(tabular);
    // une ligne à une seule cellule n'est dans le tableau que si elle touche une ligne du tableau à plusieurs cellules
    const multi = lines.map((l) => l.cells.length >= 2);
    isTab.forEach((t, i) => { if (t && !multi[i]) { let k = i; while (k > 0 && isTab[k - 1] && !multi[k]) k--; let j = i; while (j < lines.length - 1 && isTab[j + 1] && !multi[j]) j++; if (!(multi[k] || multi[j] || (k > 0 && multi[k - 1]) || (j < lines.length - 1 && multi[j + 1]))) isTab[i] = false; } });

    const para: string[] = []; // paragraphes de la page, séparés par une ligne vide à la sortie
    const addFlow = (cells: { text: string; y: number; h: number }[]) => {
      let cur = "", prev: { y: number; h: number; text: string } | null = null;
      for (const c of cells) {
        const newPara = !prev || c.y - prev.y > c.h * 1.75 || BULLET.test(c.text) || /:$/.test(prev.text);
        if (newPara) { if (cur) para.push(cur); cur = c.text; } else cur += ` ${c.text}`;
        prev = c;
      }
      if (cur) para.push(cur);
    };
    let flow: { text: string; y: number; h: number }[] = [];
    const flush = () => { if (flow.length) addFlow(flow); flow = []; };
    let i = 0;
    while (i < lines.length) {
      if (!isTab[i]) { flow.push({ text: lines[i]!.cells.map((c) => c.text).join(" "), y: lines[i]!.y, h: lines[i]!.h }); i++; continue; }
      flush();
      // bloc de tableau : on lit colonne par colonne
      let j = i; while (j < lines.length && isTab[j]) j++;
      const cols = new Map<number, { text: string; y: number; h: number }[]>();
      for (const l of lines.slice(i, j)) for (const c of l.cells) { const k = bandOf(c.x0); (cols.get(k) ?? cols.set(k, []).get(k)!).push({ text: c.text, y: l.y, h: l.h }); }
      for (const k of [...cols.keys()].sort((x, y) => x - y)) addFlow(cols.get(k)!);
      i = j;
    }
    flush();
    out.push(para.join("\n\n"));
  }
  return out.filter(Boolean).join("\n\n");
}
