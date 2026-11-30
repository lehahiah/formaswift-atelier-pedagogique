import { mkdirSync, writeFileSync } from "node:fs";
import { renderSvg } from "../mindmap/src/svg.ts";
import { snapshotFor } from "../shared/snapshot-for.ts";
import { svgToPng } from "../../scripts/svg-to-png.ts";
import { t01Like } from "../mindmap/src/t01like.ts";
import { buildDocx } from "./build.ts";

const out = new URL("../../artifacts/g1-03/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const data = t01Like();
const map = await svgToPng(renderSvg(data));
for (const audience of ["concepteur", "apprenant"] as const) {
  const buf = await buildDocx({ snapshot: snapshotFor(audience, data), map });
  writeFileSync(`${out}T01-${audience}.docx`, buf);
  console.log(`docx ${audience}: ${buf.length} octets`);
}
