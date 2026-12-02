/**
 * Reconstruction du texte d'un PDF (G2-27, étape 2) à partir des fragments de texte positionnés que fournit le lecteur de PDF.
 * Regroupe les fragments en lignes, les lignes en paragraphes (une phrase coupée en fin de ligne est recollée), et lit les tableaux
 * colonne par colonne. Les colonnes sont repérées par leurs « gouttières » : les bandes blanches verticales qui traversent le tableau
 * (faute de pouvoir lire ses traits). Un en-tête de colonne en capitales est reporté sur les pages suivantes si elles ne le répètent pas.
 * Le résultat est un texte brut montré à la personne avant toute analyse. Domaine pur : aucune dépendance au lecteur de PDF.
 */
export interface PdfItem { str: string; x: number; y: number; w: number; h: number }
export interface PdfPage { items: PdfItem[] }

interface Cell { text: string; y: number; h: number }
interface Line { items: PdfItem[]; y: number; h: number; strictCells: number }

const BULLET = /^(?:[-•*–·▪]|\d+[.)]|[a-z][.)])\s+/i;
const HEADER_PREFIX = /^[A-ZÀ-ÝŒ][A-ZÀ-ÝŒ’'\- ]{7,}(?=\s|$)/;
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : 0; };

function toLines(items: PdfItem[]): Line[] {
  const its = items.filter((i) => i.str.trim() !== "").sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: PdfItem[][] = [];
  for (const it of its) {
    const row = rows[rows.length - 1];
    const ref = row ? median(row.map((r) => r.y)) : 0;
    if (row && Math.abs(it.y - ref) <= Math.max(it.h, 1) * 0.5) row.push(it); else rows.push([it]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    const h = median(row.map((r) => r.h)) || 10;
    let cells = 1;
    for (let i = 1; i < row.length; i++) if (row[i]!.x - (row[i - 1]!.x + row[i - 1]!.w) > h * 1.5) cells++;
    return { items: row, y: median(row.map((r) => r.y)), h, strictCells: cells };
  });
}

const textOf = (items: PdfItem[], h: number): string => {
  let out = "";
  items.forEach((it, i) => { const gap = i ? it.x - (items[i - 1]!.x + items[i - 1]!.w) : 0; out += (i && gap > h * 0.12 ? " " : "") + it.str.trim(); });
  return out;
};

/** Frontières entre colonnes : milieux des bandes blanches verticales, d'au moins 0,45 de hauteur de ligne, traversant le tableau (de rares lignes pleine largeur sont tolérées). */
function gutters(all: Line[]): number[] {
  const xs = all.flatMap((l) => l.items);
  const x0 = Math.floor(Math.min(...xs.map((i) => i.x))), x1 = Math.ceil(Math.max(...xs.map((i) => i.x + i.w)));
  // les lignes de texte courant pleine largeur (sans écart interne) ne comptent pas : elles ne font pas partie des colonnes
  const hasGap = (l: Line) => l.items.some((it, k) => k > 0 && it.x - (l.items[k - 1]!.x + l.items[k - 1]!.w) >= l.h * 0.8);
  // ni les intitulés en capitales (« RÉFÉRENTIEL D'ÉVALUATION définit… »), qui s'étendent souvent sur deux colonnes
  const isHeading = (l: Line) => HEADER_PREFIX.test(textOf(l.items, l.h));
  const withGap = all.filter((l) => !isHeading(l) && hasGap(l));
  // si le tableau montre assez de lignes à colonnes, seules celles-ci comptent : une ligne d'intitulé ou de texte isolée ne masque pas une gouttière
  const lines = withGap.length >= 3 ? withGap : all.filter((l) => !isHeading(l) && (hasGap(l) || Math.max(...l.items.map((i) => i.x + i.w)) - Math.min(...l.items.map((i) => i.x)) < (x1 - x0) * 0.85));
  if (lines.length < 2) return [];
  const cover = new Array<number>(x1 - x0 + 1).fill(0);
  for (const l of lines) {
    const hit = new Set<number>();
    for (const it of l.items) for (let x = Math.floor(it.x); x <= Math.ceil(it.x + it.w); x++) hit.add(x - x0);
    hit.forEach((b) => { if (b >= 0 && b < cover.length) cover[b]!++; });
  }
  const min = Math.max(5, median(lines.map((l) => l.h)) * 0.45);
  let out: number[] = [];
  let start = -1;
  const close = (end: number) => { if (start > 0 && end < cover.length - 1 && end - start + 1 >= min) out.push(x0 + (start + end) / 2); start = -1; };
  const allowed = lines.length >= 8 ? Math.max(1, Math.floor(lines.length * 0.05)) : 0; // une ou deux lignes d'intitulé peuvent chevaucher une gouttière
  cover.forEach((c, b) => { if (c <= allowed) { if (start < 0) start = b; } else close(b - 1); });
  close(cover.length - 1);
  // une « colonne » presque vide de texte (numéros de liste, puces) n'est pas une colonne : on retire la gouttière qui la sépare de sa voisine
  const textIn = (lo: number, hi: number) => Math.max(0, ...lines.map((l) => l.items.filter((it) => it.x >= lo - 1 && it.x < hi - 1).reduce((n, it) => n + it.str.trim().length, 0)));
  for (let changed = true; changed && out.length > 0;) {
    changed = false;
    const edges = [x0 - 1, ...out, x1 + 1];
    for (let k = 0; k < edges.length - 1; k++) {
      if (textIn(edges[k]!, edges[k + 1]!) < 8) { out = out.filter((_, i) => i !== (k === 0 ? 0 : k - 1)); changed = true; break; }
    }
  }
  return out;
}

export function layoutPdfText(pages: PdfPage[]): string {
  const out: string[] = [];
  let carried = new Map<number, string>(); // en-têtes de colonnes vus sur les pages précédentes
  let carriedCols = 0;
  let prevBounds: number[] = []; // gouttières de la page précédente : une colonne vide sur une page ne doit pas décaler les numéros de colonnes
  const startsAfterGap = (l: Line) => l.items.filter((it, k) => k > 0 && it.x - (l.items[k - 1]!.x + l.items[k - 1]!.w) >= l.h * 0.8).map((it) => Math.round(it.x / 4));
  const allLines = pages.map((p) => toLines(p.items));
  // débuts de cellules qui reviennent dans le document : un fragment précédé d'un écart d'au moins 0,8 hauteur de ligne, au même endroit sur au moins 4 lignes (toutes pages confondues : une dernière page courte reste un tableau)
  const seen = new Map<number, number>();
  for (const ls of allLines) for (const l of ls) for (const k of new Set(startsAfterGap(l))) seen.set(k, (seen.get(k) ?? 0) + 1);
  const recurring = new Set([...seen].filter(([, n]) => n >= 4).map(([k]) => k));
  for (const lines of allLines) {
    if (lines.length === 0) continue;
    const flags = lines.map((l) => l.strictCells >= 2 || startsAfterGap(l).some((k) => recurring.has(k) || recurring.has(k - 1) || recurring.has(k + 1)));
    // le tableau commence à la première ligne à plusieurs cellules qui a une voisine à plusieurs cellules dans les quatre lignes proches (une ligne isolée n'est pas un tableau)
    const dense = (i: number, dir: 1 | -1) => { let n = 0; for (let k = 0; k < 5; k++) if (flags[i + dir * k]) n++; return flags[i] === true && n >= 2; };
    const multi: number[] = [];
    flags.forEach((f, i) => { if (f && (dense(i, 1) || dense(i, -1))) multi.push(i); });
    let bounds: number[] = [];
    let from = 0, to = -1, end = -1;
    if (multi.length >= 2) {
      from = multi[0]!; to = multi[multi.length - 1]!;
      // le bloc du tableau continue tant que l'écart entre deux lignes reste petit (rangées suivantes, texte d'une seule cellule)
      end = to;
      while (end + 1 < lines.length && lines[end + 1]!.y - lines[end]!.y < lines[end]!.h * 6) end++;
      // les gouttières se cherchent sur tout le bloc ; si un texte de suite les masque, on retire les dernières lignes une à une
      for (let e = end; e >= to && bounds.length === 0; e--) bounds = gutters(lines.slice(from, e + 1));
    }
    // si toutes les gouttières de cette page sont celles de la page précédente (à 8 points près), on garde le jeu complet de la page précédente
    if (bounds.length > 0 && prevBounds.length > bounds.length && bounds.every((b) => prevBounds.some((q) => Math.abs(q - b) <= 8))) bounds = prevBounds;
    if (bounds.length > 0) prevBounds = bounds;
    const colOf = (x: number) => bounds.filter((b) => x >= b - 1).length;
    const crosses = (l: Line) => bounds.some((b) => l.items.some((it) => it.x < b - 1 && it.x + it.w > b + 1));
    const colsUsed = (l: Line) => new Set(l.items.map((it) => colOf(it.x))).size;
    // dans le tableau : lignes du bloc qui ne traversent aucune gouttière (une ligne pleine largeur est du texte courant)
    const isTab: boolean[] = [];
    lines.forEach((l, i) => {
      const inside = bounds.length > 0 && i >= from && i <= end && !crosses(l);
      isTab.push(inside && (i <= to || colsUsed(l) >= 2 || (isTab[i - 1] === true && l.y - lines[i - 1]!.y < l.h * 2.2)));
    });

    const para: string[] = [];
    const addFlow = (cells: Cell[]): string[] => {
      const res: string[] = [];
      let cur = "", prev: Cell | null = null;
      for (const c of cells) {
        const newPara = !prev || c.y - prev.y > c.h * 1.75 || BULLET.test(c.text) || /:$/.test(prev.text);
        if (newPara) { if (cur) res.push(cur); cur = c.text; } else cur += ` ${c.text}`;
        prev = c;
      }
      if (cur) res.push(cur);
      return res;
    };
    let flow: Cell[] = [];
    const flush = () => { if (flow.length) para.push(...addFlow(flow)); flow = []; };
    let i = 0;
    while (i < lines.length) {
      if (!isTab[i]) { flow.push({ text: textOf(lines[i]!.items, lines[i]!.h), y: lines[i]!.y, h: lines[i]!.h }); i++; continue; }
      flush();
      let j = i; while (j < lines.length && isTab[j]) j++;
      const cols = new Map<number, Cell[]>();
      for (const l of lines.slice(i, j)) {
        const byCol = new Map<number, PdfItem[]>();
        for (const it of l.items) { const k = colOf(it.x); (byCol.get(k) ?? byCol.set(k, []).get(k)!).push(it); }
        for (const [k, its] of byCol) (cols.get(k) ?? cols.set(k, []).get(k)!).push({ text: textOf(its, l.h), y: l.y, h: l.h });
      }
      const nCols = bounds.length + 1;
      if (nCols !== carriedCols) { carried = new Map(); carriedCols = nCols; }
      for (const k of [...cols.keys()].sort((a, b) => a - b)) {
        const paras = addFlow(cols.get(k)!);
        const head = paras[0] ? HEADER_PREFIX.exec(paras[0]) : null;
        if (head) carried.set(k, head[0].trim());
        else if (carried.has(k)) paras.unshift(carried.get(k)!); // en-tête de colonne non répété sur cette page
        para.push(...paras);
      }
      i = j;
    }
    flush();
    out.push(para.join("\n\n"));
  }
  return out.filter(Boolean).join("\n\n");
}
