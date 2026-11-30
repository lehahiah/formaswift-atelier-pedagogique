import { mkdirSync, writeFileSync } from "node:fs";
import { renderSvg } from "../../src/domain/mindmap/svg.ts";
import { snapshotFor } from "../shared/snapshot-for.ts";
import { svgToPng } from "../../scripts/svg-to-png.ts";
import { t01Like } from "../mindmap/src/t01like.ts";
import { buildDocx } from "./build.ts";
import { fontFaceCss, manrope } from "../shared/fonts.ts";
import { coverBackground } from "../shared/charte-node.ts";

const out = new URL("../../artifacts/g1-03/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const data = t01Like();
const fonts = manrope();
const map = await svgToPng(renderSvg(data), 2, fontFaceCss(fonts));
for (const audience of ["concepteur", "apprenant"] as const) {
  const buf = await buildDocx({ snapshot: snapshotFor(audience, data), map, fonts, cover: coverBackground() });
  writeFileSync(`${out}T01-${audience}.docx`, buf);
  console.log(`docx ${audience}: ${buf.length} octets`);
}
