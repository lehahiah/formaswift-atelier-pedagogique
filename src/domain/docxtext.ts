/**
 * Texte d'un document Word (G2-32) à partir de son `word/document.xml` : un paragraphe par ligne, une rangée de tableau par ligne
 * avec ses cellules séparées par une tabulation, les puces de liste rendues par « - ». Domaine pur (aucun analyseur XML nécessaire).
 */
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m);

export function docxXmlText(xml: string): string {
  const out: string[] = [];
  let para = "", inText = false, bullet = false, depth = 0;
  let row: string[] | null = null, cell: string[] | null = null;
  const re = /<(\/?)(w:p|w:tc|w:tr|w:t|w:tab|w:br|w:cr|w:numPr|w:tbl)\b[^>]*?(\/?)>|([^<]+)/g;
  for (let m = re.exec(xml); m; m = re.exec(xml)) {
    const [, close, tag, self, text] = m;
    if (text !== undefined) { if (inText) para += decode(text); continue; }
    const open = !close, empty = self === "/";
    switch (tag) {
      case "w:t": inText = open && !empty; break;
      case "w:tab": if (open) para += cell ? " " : "\t"; break;
      case "w:br": case "w:cr": if (open) para += cell ? " " : "\n"; break;
      case "w:numPr": if (open) bullet = true; break;
      case "w:p":
        if (open && !empty) { para = ""; bullet = false; break; }
        if (close || empty) {
          const t = para.replace(/[  ]+/g, " ").trim();
          if (cell) { if (t) cell.push(t); }
          else if (t) out.push(...(bullet ? `- ${t}` : t).split("\n").map((l) => l.trim()).filter(Boolean));
          para = ""; bullet = false;
        }
        break;
      case "w:tbl": depth += open ? 1 : -1; break;
      case "w:tr": if (depth === 1) { if (open) row = []; else if (row) { if (row.some(Boolean)) out.push(row.join("\t")); row = null; } } break;
      case "w:tc": if (depth === 1) { if (open) cell = []; else if (cell) { row?.push(cell.join(" ")); cell = null; } } break;
    }
  }
  return out.join("\n");
}
