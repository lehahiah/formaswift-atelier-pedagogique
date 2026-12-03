import { docxXmlText } from "../../domain/docxtext";

export const MAX_DOC_BYTES = 15 * 1024 * 1024;
export class DocReadError extends Error {}

/**
 * Lit le texte d'un document Word (.docx) dans le navigateur, sans bibliothèque : le fichier est une archive ZIP ; on y cherche
 * `word/document.xml` (répertoire central de l'archive), on le décompresse avec l'API du navigateur, puis on en tire le texte.
 */
export async function readDocxText(file: File): Promise<string> {
  if (file.size > MAX_DOC_BYTES) throw new DocReadError("Ce fichier dépasse 15 Mo : collez plutôt le texte du programme.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // fin du répertoire central : signature 0x06054b50, cherchée depuis la fin (commentaire d'archive éventuel)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new DocReadError("Ce fichier n'est pas un document Word (.docx) lisible. Un ancien format .doc doit d'abord être enregistré en .docx.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    if (name === "word/document.xml") {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const raw = buf.subarray(start, start + size);
      let xml: string;
      if (method === 0) xml = dec.decode(raw);
      else if (method === 8) xml = await new Response(new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
      else throw new DocReadError("Ce document Word utilise une compression inconnue : collez plutôt son texte.");
      const text = docxXmlText(xml);
      if (!text.trim()) throw new DocReadError("Ce document Word ne contient pas de texte lisible.");
      return text;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new DocReadError("Ce fichier n'est pas un document Word (.docx) : la partie qui contient le texte est introuvable.");
}
