/** Génération 100 % cliente (G1-03/04, risque K15) : DOCX et PDF produits dans le navigateur, sans serveur. */
import { pdf } from "@react-pdf/renderer";
import { buildDocx } from "../build.ts";
import { reactPdfDocument } from "../../export-pdf/reactpdf.ts";

const bytes = (a: ArrayBuffer | Uint8Array) => Array.from(a instanceof Uint8Array ? a : new Uint8Array(a));

(window as any).__gen = {
  async docx(snapshot: any, png: number[], width: number, height: number, cover?: number[]) {
    const t0 = performance.now();
    const out = await buildDocx({ snapshot, map: { png: new Uint8Array(png), width, height }, cover: cover ? new Uint8Array(cover) : undefined });
    return { bytes: bytes(out), ms: performance.now() - t0 };
  },
  async pdf(snapshot: any, png: number[], cover?: number[]) {
    const t0 = performance.now();
    const blob = await pdf(reactPdfDocument(snapshot, { png: new Uint8Array(png), cover: cover ? new Uint8Array(cover) : undefined }) as any).toBlob();
    return { bytes: bytes(await blob.arrayBuffer()), ms: performance.now() - t0 };
  },
};
document.getElementById("status")!.textContent = "prêt";
