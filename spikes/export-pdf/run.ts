import { mkdirSync, writeFileSync } from "node:fs";
import { renderSvg } from "../../src/domain/mindmap/svg.ts";
import { t01Like } from "../mindmap/src/t01like.ts";
import { snapshotFor } from "../shared/snapshot-for.ts";
import { buildPdfChromium } from "./chromium.ts";
import { buildPdfReact } from "./reactpdf-node.ts";
import { fontFaceCss, manrope } from "../shared/fonts.ts";
import { useManrope } from "./reactpdf.ts";
import { coverBackground } from "../shared/charte-node.ts";
import { svgToPng } from "../../scripts/svg-to-png.ts";

const out = new URL("../../artifacts/g1-04/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const data = t01Like();
const svg = renderSvg(data);
const fonts = manrope();
const fontCss = fontFaceCss(fonts);
useManrope(fonts);
for (const audience of ["concepteur", "apprenant"] as const) {
  const buf = await buildPdfChromium(snapshotFor(audience, data), svg, { fontCss, coverDataUrl: `data:image/png;base64,${Buffer.from(coverBackground()).toString("base64")}` });
  writeFileSync(`${out}T01-${audience}.chromium.pdf`, buf);
  console.log(`pdf chromium ${audience}: ${buf.length} octets`);
}

const map = await svgToPng(svg, 2, fontCss);
const r = await buildPdfReact(snapshotFor("concepteur", data), { ...map, cover: coverBackground() });
writeFileSync(`${out}T01-concepteur.reactpdf.pdf`, r);
console.log(`pdf react-pdf concepteur: ${r.length} octets`);
