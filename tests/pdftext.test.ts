import { describe, expect, it } from "vitest";
import { layoutPdfText, type PdfItem } from "../src/domain/pdftext.ts";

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

  it("tableau à quatre colonnes serrées sur deux pages : colonnes séparées, en-têtes reportés, colonne vide sur la seconde page", () => {
    const X = [50, 220, 404, 572]; // colonnes de 160 points séparées par 11 points : l'écart est inférieur à 1,5 hauteur de ligne
    const EDGE = [209, 393, 561, 775];
    const row = (y: number, ...cells: (string | null)[]) => cells.flatMap((c, i): PdfItem[] => (c ? [{ str: c, x: X[i]!, y, w: EDGE[i]! - X[i]!, h: H }] : []));
    const p1 = page(
      row(100, "ACTIVITES decrit", "COMPETENCES identifie", "MODALITES D'EVALUATION", "CRITERES D'EVALUATION"),
      row(130, "Activite N 1 : Animer", "C1.1 Concevoir un atelier", "Mise en situation", "Le deroule est coherent"),
      row(142, "des ateliers", "pour un public", "d'un atelier fictif", "avec les objectifs"),
      row(180, "A1.1 Preparation", "C1.2 Animer un atelier", "Le candidat devra", "La participation est"),
      row(192, null, "en groupe", "1. Proposer un deroule", "favorisee"),
      row(230, "A1.2 Animation", "C1.3 Evaluer", "Mise en situation 2", "Les acquis sont mesures"),
    );
    // seconde page : la première colonne est vide et aucun en-tête n'est répété ; les cellules vont jusqu'au bord de leur colonne (comme dans un vrai tableau)
    const span = [[220, 393], [404, 561], [572, 775]] as const;
    const wide = (y: number, ...t: string[]): PdfItem[] => t.map((str, i) => ({ str, x: span[i]![0], y, w: span[i]![1] - span[i]![0], h: H }));
    const p2 = page(
      wide(100, "C2.1 Conseiller la direction", "Mise en situation 3 : un cas reel", "Le conseil est argumente et clair"),
      wide(130, "C2.2 Rediger un document", "Le candidat devra proposer ici", "Le document est clair et precis"),
      wide(160, "C2.3 Presenter un bilan", "Presenter un bilan oral", "Le bilan est complet et chiffre"),
    );
    const paras = layoutPdfText([p1, p2]).split("\n\n");
    const at = (txt: string) => paras.findIndex((x) => x.includes(txt));
    // chaque colonne est lue d'un bloc : activités, puis compétences, puis modalités, puis critères
    expect(at("A1.2 Animation")).toBeLessThan(at("C1.1 Concevoir un atelier pour un public"));
    expect(at("C1.3 Evaluer")).toBeLessThan(at("Mise en situation d'un atelier fictif"));
    expect(at("1. Proposer un deroule")).toBeLessThan(at("Le deroule est coherent avec les objectifs"));
    expect(paras).toContain("C1.2 Animer un atelier en groupe");
    expect(paras).toContain("La participation est favorisee");
    // page 2 : les en-têtes de colonnes de la page 1 sont reportés, et la colonne des compétences garde son rang
    const crit2 = paras.slice(paras.lastIndexOf("CRITERES D'EVALUATION"));
    expect(crit2).toContain("Le conseil est argumente et clair");
    expect(paras.filter((x) => x === "MODALITES D'EVALUATION").length).toBe(2);
    expect(paras.filter((x) => x === "COMPETENCES").length).toBe(1); // en-tête reporté sur la page 2 : le préfixe en capitales de la phrase d'origine de la page 1
  });

  it("un en-tête ou un pied de page répété sur chaque page (titre, « Page 2 sur 3 ») est retiré", () => {
    const pg = (n: number, body: string) => page(line("Référentiel fictif niveau 6", 50, 30), line(body, 50, 100), line(`Page ${n} sur 3`, 50, 800));
    const t = layoutPdfText([pg(1, "Premier texte."), pg(2, "Deuxième texte."), pg(3, "Troisième texte.")]);
    expect(t).toBe("Premier texte.\n\nDeuxième texte.\n\nTroisième texte.");
  });

  it("« A1.2 », « C2.1 », « Activité 3 » ou un bloc RNCP ouvrent toujours un paragraphe, même sans espace au-dessus", () => {
    const t = layoutPdfText([page(line("Activité 1. Gestion administrative", 50, 100), line("A1.1 Veille juridique", 50, 100 + LH), line("C1.1 Mettre en oeuvre une veille", 50, 100 + 2 * LH))]);
    expect(t.split("\n\n")).toEqual(["Activité 1. Gestion administrative", "A1.1 Veille juridique", "C1.1 Mettre en oeuvre une veille"]);
  });

  it("une ligne qui s'arrête bien avant le bord, suivie d'un verbe à l'infinitif, termine un paragraphe (compétences d'une même cellule)", () => {
    const full = "Analyser les besoins du projet en recueillant les exigences du client et";
    const t = layoutPdfText([page(line(full, 50, 100), line("des utilisateurs finaux", 50, 100 + LH), line("Évaluer les plateformes selon les besoins du projet en analysant", 50, 100 + 2 * LH), line("les fonctionnalités", 50, 100 + 3 * LH))]);
    expect(t.split("\n\n")).toEqual([`${full} des utilisateurs finaux`, "Évaluer les plateformes selon les besoins du projet en analysant les fonctionnalités"]);
  });

  it("une cellule coupée par le changement de page est recollée à sa colonne (la suite commence par une minuscule)", () => {
    const span = [[50, 320], [330, 600]] as const;
    const cell = (y: number, ...t: string[]): PdfItem[] => t.map((str, i) => ({ str, x: span[i]![0], y, w: span[i]![1] - span[i]![0], h: H }));
    const p1 = page(cell(100, "COMPETENCES", "CRITERES D'EVALUATION"), cell(130, "C1.1 Concevoir un atelier", "La participation est favorisee."), cell(160, "C1.2 Animer un groupe", "Le deroule est coherent avec les"));
    const p2 = page(cell(100, "C1.3 Evaluer les acquis", "objectifs fixes par le commanditaire"), cell(130, "C1.4 Conseiller", "Le bilan est complet."), cell(160, "C1.5 Rediger", "Le document est clair."));
    const paras = layoutPdfText([p1, p2]).split("\n\n");
    expect(paras).toContain("Le deroule est coherent avec les objectifs fixes par le commanditaire");
    expect(paras).not.toContain("objectifs fixes par le commanditaire");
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
