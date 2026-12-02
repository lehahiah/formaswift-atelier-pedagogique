/**
 * Cellules d'un tableau de PDF (G2-27, étape 4) : beaucoup de PDF (exports de Word, de LibreOffice) découpent le texte de chaque cellule
 * dans un rectangle de découpe. Ces rectangles sont la grille réelle du tableau : plus besoin de deviner les colonnes à partir du texte.
 * On les relève dans la liste d'opérations de la page (sauvegarde d'état, matrice de transformation, chemin, découpe), sans dépendre
 * de pdf.js : les codes d'opérations lui sont passés. Domaine pur.
 */
export interface PdfOps { fnArray: number[]; argsArray: unknown[] }
export interface OpIds { save: number; restore: number; transform: number; constructPath: number; clip: number; eoClip: number }
export interface CellRect { x0: number; y0: number; x1: number; y1: number }
type M = [number, number, number, number, number, number];

const mul = (a: M, b: M): M => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

/** Rectangles de découpe de la page, en coordonnées « haut vers bas » (comme les fragments de texte), dédoublonnés. */
export function clipRects(ops: PdfOps, ids: OpIds, pageHeight: number): CellRect[] {
  let ctm: M = [1, 0, 0, 1, 0, 0];
  const stack: M[] = [];
  let lastBox: [number, number, number, number] | null = null;
  const seen = new Set<string>();
  const out: CellRect[] = [];
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as unknown;
    if (fn === ids.save) stack.push(ctm);
    else if (fn === ids.restore) ctm = stack.pop() ?? ctm;
    else if (fn === ids.transform && Array.isArray(args) && args.length >= 6) ctm = mul(args as unknown as M, ctm);
    else if (fn === ids.constructPath) {
      // pdf.js ≥ 5 : [opération de peinture, [données du chemin], [xmin, ymin, xmax, ymax]]
      const a = args as unknown[];
      const mm = a?.[2] as ArrayLike<number> | undefined;
      lastBox = mm && mm.length >= 4 && [0, 1, 2, 3].every((k) => Number.isFinite(mm[k])) ? [mm[0]!, mm[1]!, mm[2]!, mm[3]!] : null;
    } else if ((fn === ids.clip || fn === ids.eoClip) && lastBox) {
      const [ax, ay, bx, by] = lastBox;
      const pts = [[ax, ay], [bx, by]].map(([x, y]) => [x! * ctm[0] + y! * ctm[2] + ctm[4], x! * ctm[1] + y! * ctm[3] + ctm[5]] as const);
      const x0 = Math.min(pts[0]![0], pts[1]![0]), x1 = Math.max(pts[0]![0], pts[1]![0]);
      const y0 = pageHeight - Math.max(pts[0]![1], pts[1]![1]), y1 = pageHeight - Math.min(pts[0]![1], pts[1]![1]);
      const key = [x0, y0, x1, y1].map((v) => Math.round(v)).join(",");
      if (!seen.has(key) && x1 - x0 > 4 && y1 - y0 > 4) { seen.add(key); out.push({ x0, y0, x1, y1 }); }
      lastBox = null;
    }
  });
  return out;
}
