import { readFileSync } from "node:fs";

/** Manrope (SIL OFL 1.1, voir assets/fonts/manrope/OFL.txt). Lecture côté Node ; les octets sont passés aux exports. */
export interface FontPack { regular: Uint8Array; bold: Uint8Array }
const dir = new URL("../../assets/fonts/manrope/", import.meta.url);
export const manrope = (): FontPack => ({
  regular: new Uint8Array(readFileSync(new URL("Manrope-Regular.ttf", dir))),
  bold: new Uint8Array(readFileSync(new URL("Manrope-Bold.ttf", dir))),
});
export const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
/** Feuille de style @font-face autonome (données intégrées), pour HTML et SVG rasterisé. */
export const fontFaceCss = (f: FontPack) =>
  `@font-face{font-family:"Manrope";font-weight:400;src:url(data:font/ttf;base64,${b64(f.regular)}) format("truetype")}` +
  `@font-face{font-family:"Manrope";font-weight:700;src:url(data:font/ttf;base64,${b64(f.bold)}) format("truetype")}`;
