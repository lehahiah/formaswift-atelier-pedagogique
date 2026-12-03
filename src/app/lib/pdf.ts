import { clipRects } from "../../domain/pdfcells";
import { layoutPdfText, type LayoutStats, type PdfPage } from "../../domain/pdftext";
import { pdfRowsText } from "../../domain/pdfrows";

export const MAX_PDF_BYTES = 15 * 1024 * 1024;
export const MAX_PDF_PAGES = 80;
export class PdfReadError extends Error {}

/**
 * Lit le texte d'un PDF dans le navigateur (aucun envoi nulle part). La bibliothèque pdf.js et son fichier de travail ne sont chargés qu'à l'appel.
 * Renvoie le texte reconstruit (lignes recollées, tableaux lus colonne par colonne) et le nombre de pages lues.
 */
export type TableReading = "cellules" | "colonnes" | "aucun";
export async function readPdfText(file: File): Promise<{ text: string; pages: number; truncated: boolean; tables: TableReading }> {
  const { pages, n, total } = await readPdfPages(file);
  const stats: LayoutStats = { cellPages: 0, gutterPages: 0 };
  const text = layoutPdfText(pages, stats);
  const tables: TableReading = stats.cellPages > 0 ? "cellules" : stats.gutterPages > 0 ? "colonnes" : "aucun";
  if (!text.trim()) throw new PdfReadError("Ce PDF ne contient pas de texte (document scanné ?). Collez le passage utile à la main.");
  return { text, pages: n, truncated: total > MAX_PDF_PAGES, tables };
}

/** Texte d'un PDF ligne par ligne, les cellules d'une rangée de tableau séparées par une tabulation (programmes et syllabus, G2-32). */
export async function readPdfRows(file: File): Promise<{ text: string; pages: number; truncated: boolean }> {
  const { pages, n, total } = await readPdfPages(file);
  const text = pdfRowsText(pages);
  if (!text.trim()) throw new PdfReadError("Ce PDF ne contient pas de texte (document scanné ?). Collez le texte du programme à la main.");
  return { text, pages: n, truncated: total > MAX_PDF_PAGES };
}

async function readPdfPages(file: File): Promise<{ pages: PdfPage[]; n: number; total: number }> {
  if (file.size > MAX_PDF_BYTES) throw new PdfReadError(`Ce fichier fait ${(file.size / 1048576).toFixed(1).replace(".", ",")} Mo : au-delà de 15 Mo, collez plutôt le passage utile.`);
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.js";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try { doc = await task.promise; }
  catch (e) {
    const name = (e as { name?: string }).name;
    if (name === "PasswordException") throw new PdfReadError("Ce PDF est protégé par un mot de passe : l'application ne peut pas le lire.");
    throw new PdfReadError("Ce fichier n'a pas pu être lu comme un PDF.");
  }
  const total = doc.numPages, n = Math.min(total, MAX_PDF_PAGES);
  const pages: PdfPage[] = [];
  for (let i = 1; i <= n; i++) {
    const page = await doc.getPage(i);
    const { width, height } = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    // rectangles de découpe : dans les PDF exportés de Word ou d'Acrobat, ce sont les cellules des tableaux (grille exacte)
    let boxes: PdfPage["boxes"] = [];
    try {
      const ops = await page.getOperatorList();
      const O = pdfjs.OPS;
      boxes = clipRects(ops, { save: O.save, restore: O.restore, transform: O.transform, constructPath: O.constructPath, clip: O.clip, eoClip: O.eoClip }, height);
    } catch { boxes = []; } // sans les boîtes, la lecture se rabat sur les gouttières du texte
    pages.push({ width, height, boxes, items: content.items.flatMap((it) => ("str" in it ? [{ str: it.str, x: it.transform[4]!, y: height - it.transform[5]!, w: it.width, h: it.height || Math.hypot(it.transform[0]!, it.transform[1]!) }] : [])) });
  }
  await task.destroy();
  return { pages, n, total };
}
