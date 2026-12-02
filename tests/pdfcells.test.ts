import { describe, expect, it } from "vitest";
import { clipRects } from "../src/domain/pdfcells.ts";
import { layoutPdfText, type PdfPage } from "../src/domain/pdftext.ts";
import { extractReferentiel } from "../src/domain/referentiel.ts";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { tightReferentiel } from "./pdf-fixture.ts";

const ids = { save: 1, restore: 2, transform: 3, constructPath: 4, clip: 5, eoClip: 6 };
const path = (x0: number, y0: number, x1: number, y1: number) => [0, [], [x0, y0, x1, y1]];

describe("G2-27 rectangles de découpe d'un PDF (cellules des tableaux)", () => {
  it("relève les rectangles découpés, en coordonnées haut vers bas, sans doublon ni rectangle minuscule", () => {
    const r = clipRects({ fnArray: [1, 4, 5, 2, 1, 4, 6, 2, 1, 4, 5, 2, 4, 5], argsArray: [null, path(10, 700, 200, 780), null, null, null, path(10, 700, 200, 780), null, null, null, path(5, 5, 7, 7), null, null, path(300, 100, 400, 200), null] }, ids, 842);
    expect(r.map((b) => [b.x0, b.y0, b.x1, b.y1])).toEqual([[10, 62, 200, 142], [300, 642, 400, 742]]);
  });

  it("applique la matrice de transformation et la restaure après « restore »", () => {
    const r = clipRects({ fnArray: [1, 3, 4, 5, 2, 4, 5], argsArray: [null, [1, 0, 0, 1, 100, 0], path(0, 0, 50, 50), null, null, path(0, 0, 50, 50), null] }, ids, 100);
    expect(r.map((b) => [b.x0, b.x1])).toEqual([[100, 150], [0, 50]]);
  });

  it("un chemin non suivi d'une découpe (un trait, un fond) n'est pas une cellule", () => {
    expect(clipRects({ fnArray: [4, 4, 5], argsArray: [path(0, 0, 500, 2), path(0, 0, 50, 50), null] }, ids, 100)).toHaveLength(1);
  });
});

/** Lit un PDF avec pdf.js dans Node, comme l'application le fait dans le navigateur. */
async function read(buf: Buffer, withBoxes: boolean): Promise<PdfPage[]> {
  const doc = await getDocument({ data: new Uint8Array(buf), useSystemFonts: true }).promise;
  const pages: PdfPage[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i); const vp = p.getViewport({ scale: 1 }); const c = await p.getTextContent();
    const boxes = withBoxes ? clipRects(await p.getOperatorList() as never, { save: OPS.save, restore: OPS.restore, transform: OPS.transform, constructPath: OPS.constructPath, clip: OPS.clip, eoClip: OPS.eoClip }, vp.height) : [];
    pages.push({ width: vp.width, height: vp.height, boxes, items: c.items.flatMap((it) => ("str" in it ? [{ str: it.str, x: it.transform[4]!, y: vp.height - it.transform[5]!, w: it.width, h: it.height }] : [])) });
  }
  return pages;
}

describe("G2-27 tableau aux colonnes serrées : lu d'après ses cellules", () => {
  it("avec les cellules : activités, compétences et critères justes, tâches d'évaluation écartées, cellules coupées par la page recollées", async () => {
    const stats = { cellPages: 0, gutterPages: 0 };
    const text = layoutPdfText(await read(tightReferentiel(), true), stats);
    expect(stats.cellPages).toBe(2);
    const e = extractReferentiel(text);
    expect(e.competencies.map((c) => [c.depth, c.text])).toEqual([[1, "Animer des ateliers de formation pour adultes en groupe"], [2, "Preparation des ateliers"]]);
    expect(e.objectives.map((o) => o.text)).toEqual(["Concevoir le deroule d'un atelier en fonction du public", "Animer un atelier en groupe", "Evaluer les acquis des participants en fin d'atelier"]);
    expect(e.criteria.map((c) => c.text)).toEqual(["Le deroule est coherent avec les objectifs de l'atelier", "La fiche est claire et complete", "La participation de chacun est favorisee et les temps sont tenus", "La grille couvre chaque objectif", "Les acquis sont mesures avec des indicateurs observables"]);
  });

  it("colonnes séparées de 3 points seulement : sans les cellules le texte est mêlé, avec les cellules il est juste", () => {
    // fragments placés au point près : chaque cellule s'arrête 3 points avant la suivante (trop peu pour une gouttière)
    const H = 10, rows = [[100, ["Competences", "Criteres"]], [130, ["Concevoir un atelier pour un public adulte", "Le deroule est coherent et complet"]], [160, ["Animer un atelier en groupe de participants", "La participation de chacun est favorisee"]]] as const;
    const X0 = [50, 253], X1 = [250, 450];
    const items = rows.flatMap(([y, cells]) => cells.map((str, i) => ({ str, x: X0[i]!, y, w: X1[i]! - X0[i]!, h: H })));
    const boxes = rows.flatMap(([y]) => [0, 1].map((i) => ({ x0: X0[i]! - 2, y0: y - 12, x1: X1[i]! + 1.5, y1: y + 6 })));
    const without = layoutPdfText([{ items, width: 595, height: 842 }]).split("\n\n");
    const withCells = layoutPdfText([{ items, boxes, width: 595, height: 842 }]).split("\n\n");
    expect(without).not.toContain("Criteres");
    expect(withCells).toEqual(["Competences", "Concevoir un atelier pour un public adulte", "Animer un atelier en groupe de participants", "Criteres", "Le deroule est coherent et complet", "La participation de chacun est favorisee"]);
  });
});
