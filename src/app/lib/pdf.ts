import { layoutPdfText, type PdfPage } from "../../domain";

export const MAX_PDF_BYTES = 15 * 1024 * 1024;
export const MAX_PDF_PAGES = 80;
export class PdfReadError extends Error {}

/**
 * Lit le texte d'un PDF dans le navigateur (aucun envoi nulle part). La bibliothèque pdf.js et son fichier de travail ne sont chargés qu'à l'appel.
 * Renvoie le texte reconstruit (lignes recollées, tableaux lus colonne par colonne) et le nombre de pages lues.
 */
export async function readPdfText(file: File): Promise<{ text: string; pages: number; truncated: boolean }> {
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
    const height = page.getViewport({ scale: 1 }).height;
    const content = await page.getTextContent();
    pages.push({ items: content.items.flatMap((it) => ("str" in it ? [{ str: it.str, x: it.transform[4]!, y: height - it.transform[5]!, w: it.width, h: it.height || Math.hypot(it.transform[0]!, it.transform[1]!) }] : [])) });
  }
  await task.destroy();
  const text = layoutPdfText(pages);
  if (!text.trim()) throw new PdfReadError("Ce PDF ne contient pas de texte (document scanné ?). Collez le passage utile à la main.");
  return { text, pages: n, truncated: total > MAX_PDF_PAGES };
}
