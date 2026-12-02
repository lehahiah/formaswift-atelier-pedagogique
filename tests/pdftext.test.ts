import { describe, expect, it } from "vitest";
import { layoutPdfText, type PdfItem } from "../src/domain/index.ts";

const H = 10, LH = 12;
/** Une ligne de texte à (x, y) : un fragment par mot, avec des largeurs réalistes. */
const line = (text: string, x: number, y: number): PdfItem[] => {
  let cx = x;
  return text.split(" ").map((w) => { const it = { str: w, x: cx, y, w: w.length * 5, h: H }; cx += w.length * 5 + 3; return it; });
};
const page = (...ls: PdfItem[][]) => ({ items: ls.flat() });

describe("G2-27 texte d'un PDF reconstruit à partir des fragments positionnés", () => {
  it("une phrase coupée en fin de ligne est recollée ; un écart plus grand sépare les paragraphes", () => {
    const t = layoutPdfText([page(line("Conduire une réunion d'ouverture en", 50, 100), line("respectant les étapes.", 50, 100 + LH), line("Rédiger un rapport clair.", 50, 100 + LH + 30))]);
    expect(t).toBe("Conduire une réunion d'ouverture en respectant les étapes.\n\nRédiger un rapport clair.");
  });

  it("chaque puce commence un paragraphe, et un intitulé terminé par « : » est séparé de ce qui suit", () => {
    const t = layoutPdfText([page(line("Compétences attestées :", 50, 100), line("Élaborer un plan d'audit.", 50, 100 + LH), line("- Conduire une réunion", 50, 100 + 2 * LH), line("- Rédiger un rapport", 50, 100 + 3 * LH))]);
    expect(t.split("\n\n")).toEqual(["Compétences attestées :", "Élaborer un plan d'audit.", "- Conduire une réunion", "- Rédiger un rapport"]);
  });

  it("un tableau à deux colonnes est lu colonne par colonne, les cellules sur plusieurs lignes recollées", () => {
    const L = 50, R = 320;
    const t = layoutPdfText([page(
      [...line("Compétences", L, 100), ...line("Critères d'évaluation", R, 100)],
      [...line("Préparer la réunion en", L, 125), ...line("L'ordre du jour est transmis", R, 125)],
      [...line("amont", L, 125 + LH), ...line("48 h avant", R, 125 + LH)],
      [...line("Animer les échanges", L, 165), ...line("Chaque décision est notée", R, 165)],
    )]);
    const paras = t.split("\n\n");
    expect(paras).toEqual(["Compétences", "Préparer la réunion en amont", "Animer les échanges", "Critères d'évaluation", "L'ordre du jour est transmis 48 h avant", "Chaque décision est notée"]);
  });

  it("le texte pleine largeur avant et après un tableau n'est pas avalé par le tableau", () => {
    const L = 50, R = 320;
    const t = layoutPdfText([page(
      line("Introduction du document sur toute la largeur de la page, bien plus large qu'une colonne du tableau ci-dessous.", 50, 80),
      [...line("Compétences", L, 130), ...line("Critères", R, 130)],
      [...line("Préparer", L, 155), ...line("Ordre du jour", R, 155)],
      [...line("Animer", L, 185), ...line("Décisions notées", R, 185)],
      line("Conclusion du document sur toute la largeur de la page, bien plus large qu'une colonne du tableau ci-dessus.", 50, 260),
    )]);
    const paras = t.split("\n\n");
    expect(paras[0]).toContain("Introduction"); expect(paras[paras.length - 1]).toContain("Conclusion");
    expect(paras.indexOf("Critères")).toBeGreaterThan(paras.indexOf("Animer"));
  });

  it("une cellule dont le texte touche presque la colonne voisine reste dans sa colonne", () => {
    const L = 50, R = 320;
    const wide: PdfItem[] = [{ str: "Animer les échanges en reformulant les", x: L, y: 165, w: 262, h: H }]; // finit à x = 312, soit 8 avant la colonne de droite
    const t = layoutPdfText([page(
      [...line("Compétences", L, 100), ...line("Critères", R, 100)],
      [...line("Préparer", L, 125), ...line("Ordre du jour", R, 125)],
      [...wide, ...line("Chaque décision", R, 165)],
      line("positions exprimées", L, 165 + LH),
    )]);
    expect(t.split("\n\n")).toEqual(["Compétences", "Préparer", "Animer les échanges en reformulant les positions exprimées", "Critères", "Ordre du jour", "Chaque décision"]);
  });

  it("plusieurs pages : séparées par une ligne vide ; page vide ou sans texte : rien", () => {
    expect(layoutPdfText([page(line("Page un.", 50, 100)), page(line("Page deux.", 50, 100))])).toBe("Page un.\n\nPage deux.");
    expect(layoutPdfText([{ items: [] }, { items: [{ str: "  ", x: 1, y: 1, w: 3, h: 10 }] }])).toBe("");
  });

  it("deux colonnes de texte qui se touchent à peine ne sont pas prises pour un tableau d'une seule ligne", () => {
    const t = layoutPdfText([page([...line("Un seul rang", 50, 100), ...line("de deux cellules", 320, 100)])]);
    expect(t).toContain("Un seul rang"); expect(t).toContain("de deux cellules");
  });
});
