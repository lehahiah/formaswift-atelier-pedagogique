/**
 * PDF fabriqué à la main pour les tests (aucun document de tiers) : du texte en Helvetica, chaque cellule de tableau découpée par un
 * rectangle (« re W n »), comme le font les exports de Word et d'Acrobat. Coordonnées PDF (origine en bas à gauche).
 */
export interface FixtureCell { x0: number; y0: number; x1: number; y1: number; lines: string[]; size?: number }
export interface FixturePage { cells?: FixtureCell[]; text?: { x: number; y: number; s: string; size?: number }[] }

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export function buildPdf(pages: FixturePage[], size: [number, number] = [842, 595]): Buffer {
  const objs: Buffer[] = [];
  const add = (b: Buffer | string) => { objs.push(typeof b === "string" ? Buffer.from(b, "latin1") : b); return objs.length; };
  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const pageIds: number[] = [];
  const pagesId = objs.length + 1 + pages.length * 2; // réservé après les pages
  for (const p of pages) {
    let c = "";
    for (const t of p.text ?? []) c += `BT /F1 ${t.size ?? 10} Tf ${t.x} ${t.y} Td (${esc(t.s)}) Tj ET\n`;
    for (const cell of p.cells ?? []) {
      const fs = cell.size ?? 9;
      c += `q ${cell.x0} ${cell.y0} ${cell.x1 - cell.x0} ${cell.y1 - cell.y0} re W n BT /F1 ${fs} Tf ${cell.x0 + 2} ${cell.y1 - fs - 2} Td`;
      cell.lines.forEach((l, i) => { c += `${i ? ` 0 -${fs + 2} Td` : ""} (${esc(l)}) Tj`; });
      c += " ET Q\n";
    }
    const content = Buffer.from(c, "latin1");
    const cid = add(Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`, "latin1"), content, Buffer.from("\nendstream", "latin1")]));
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${size[0]} ${size[1]}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${cid} 0 R >>`));
  }
  const pid = add(`<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  if (pid !== pagesId) throw new Error("numérotation des objets");
  const root = add(`<< /Type /Catalog /Pages ${pid} 0 R >>`);
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n", "latin1")];
  const offsets: number[] = [];
  let pos = parts[0]!.length;
  objs.forEach((o, i) => { offsets.push(pos); const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), o, Buffer.from("\nendobj\n", "latin1")]); parts.push(b); pos += b.length; });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${root} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
  parts.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(parts);
}

/**
 * Référentiel fictif à quatre colonnes serrées (2 points entre le texte d'une cellule et la suivante) : la lecture par gouttières
 * ne peut pas les séparer ; seules les cellules du PDF le permettent. Deux pages, la seconde sans en-têtes ni première colonne.
 */
export function tightReferentiel(): Buffer {
  const H = 595, X = [40, 238, 440, 640, 802];
  const row = (top: number, bottom: number, texts: (string[] | null)[]): FixtureCell[] =>
    texts.flatMap((lines, i) => (lines ? [{ x0: X[i]!, y0: H - bottom, x1: X[i + 1]!, y1: H - top, lines }] : []));
  const p1 = [
    ...row(40, 70, [["REFERENTIEL D'ACTIVITES"], ["REFERENTIEL DE COMPETENCES"], ["MODALITES D'EVALUATION"], ["CRITERES D'EVALUATION"]]),
    ...row(70, 170, [["Activite 1. Animer des ateliers de", "formation pour adultes en groupe"], ["C1.1 Concevoir le deroule d'un atelier en", "fonction du public afin d'atteindre", "les objectifs"], ["Mise en situation : le candidat devra :", "- Proposer un deroule d'atelier", "- Rediger une fiche d'animation"], ["Le deroule est coherent avec les objectifs", "de l'atelier.", "", "La fiche est claire et complete."]]),
    ...row(170, 260, [["A1.1 Preparation des ateliers"], ["C1.2 Animer un atelier en groupe afin", "de favoriser la participation"], ["Mise en situation : le candidat devra :", "- Animer une sequence de trente minutes"], ["La participation de chacun est", "favorisee et les temps sont tenus."]]),
  ];
  const p2 = [
    ...row(40, 140, [null, ["C2.1 Evaluer les acquis des participants", "en fin d'atelier"], ["Etude de cas : le candidat devra :", "- Construire une grille"], ["La grille couvre chaque objectif.", "", "Les acquis sont mesures avec des", "indicateurs observables."]]),
  ];
  return buildPdf([{ cells: p1 }, { cells: p2 }]);
}
