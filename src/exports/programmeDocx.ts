/**
 * Export Word du programme de formation et du syllabus (G2-18) : docx, côté navigateur ou Node, à partir du même modèle de blocs que l'aperçu.
 * Charte FormaSwift V1.4 : Manrope, turquoise profond pour les titres et en-têtes de tableau (texte blanc), rose en barre seulement, jamais en texte ;
 * pas d'italique ; mention de copyright en pied de chaque page ; titres et tableaux natifs, en-têtes de tableau répétés.
 * Ne dépend ni de Next ni de React ; chargé à la demande par l'interface (la bibliothèque est lourde).
 */
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { COPYRIGHT, type Block, type DocKind, type Inline } from "../domain/index.ts";

const TURQ = "007A6E", ANTH = "2F3E46", GREY = "65757D", ROSE = "F497AB", ROSE_LIGHT = "FBDDE0", LIGHT = "F6F9FA";
const FONT = "Manrope";
const FULL = 9638; // largeur utile A4 portrait, marges de 2 cm (DXA)

export interface ProgrammeDocxOptions {
  kind: DocKind;
  title: string;
  /** Brouillon : des mentions restent à renseigner ; le document porte un bandeau BROUILLON et ses encadrés « À compléter ». */
  draft: boolean;
  logo?: Uint8Array;
  fonts?: { regular: Uint8Array; bold: Uint8Array };
}

const run = (text: string, o: { bold?: boolean; size?: number; color?: string; shade?: string; caps?: boolean } = {}) =>
  new TextRun({ text, font: FONT, size: o.size ?? 21, bold: o.bold, color: o.color ?? ANTH, ...(o.caps ? { allCaps: true } : {}), ...(o.shade ? { shading: { type: ShadingType.CLEAR, fill: o.shade, color: "auto" } } : {}) });

function runs(xs: Inline[], o: { bold?: boolean; size?: number; color?: string } = {}): TextRun[] {
  return xs.map((x) => {
    if (x.t === "text") return run(x.text, { ...o, bold: o.bold || x.bold });
    if (x.t === "tag") return run(`  ${x.text}`, { ...o, bold: true, color: TURQ, size: 18 });
    if (x.t === "gap") return run(`À compléter : ${x.label}`, { ...o, bold: true, shade: ROSE_LIGHT });
    return new TextRun({ break: 1, font: FONT, size: o.size ?? 21 });
  });
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "D9E3E6" };
const borders = { top: border, bottom: border, left: border, right: border };

function widthsFor(headers: string[]): number[] {
  const presets: Record<string, number[]> = {
    "Séquence|Activité|Format|Durée": [1800, 3700, 2400, 1738],
    "Objectif|Activités|Évaluation et critères": [3200, 3200, 3238],
  };
  const w = presets[headers.join("|")];
  if (w) return w;
  const each = Math.floor(FULL / headers.length);
  return headers.map(() => each);
}

function table(b: Extract<Block, { t: "table" }>): Table {
  const widths = widthsFor(b.headers);
  const cellOf = (xs: Inline[], i: number, head = false) => new TableCell({
    width: { size: widths[i]!, type: WidthType.DXA }, borders, margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: head ? { type: ShadingType.CLEAR, fill: TURQ, color: "auto" } : undefined,
    children: [new Paragraph({ spacing: { after: 20 }, children: runs(xs, { size: 19, bold: head, color: head ? "FFFFFF" : ANTH }) })],
  });
  return new Table({
    width: { size: FULL, type: WidthType.DXA }, columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: b.headers.map((h, i) => cellOf([{ t: "text", text: h }], i, true)) }),
      ...b.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cellOf(c, i)) })),
    ],
  });
}

export async function buildProgrammeDocx(blocks: Block[], o: ProgrammeDocxOptions): Promise<Uint8Array> {
  const children: (Paragraph | Table)[] = [];
  if (o.draft) children.push(new Paragraph({ spacing: { after: 160 }, children: [run("BROUILLON : des mentions restent à renseigner.", { bold: true, shade: ROSE_LIGHT })] }));
  for (const b of blocks) {
    switch (b.t) {
      case "kicker":
        children.push(new Paragraph({ spacing: { after: 60 }, children: [run(b.text, { bold: true, size: 17, color: TURQ, caps: true })] }));
        break;
      case "title":
        children.push(new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 100 }, children: [run(b.text, { bold: true, size: 48, color: TURQ })] }));
        children.push(new Paragraph({ spacing: { after: 240 }, indent: { right: 8400 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: ROSE, space: 1 } }, children: [] }));
        break;
      case "h":
        children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 280, after: 100 }, children: [run(b.text, { bold: true, size: 20, color: TURQ, caps: true })] }));
        break;
      case "p":
        children.push(new Paragraph({ spacing: { after: 100 }, keepNext: false, children: runs(b.inline, b.muted ? { size: 19, color: GREY } : {}) }));
        break;
      case "ul":
        for (const it of b.items) children.push(new Paragraph({ numbering: { reference: "puces", level: Math.min(it.depth, 4) }, spacing: { after: 40 }, children: runs(it.inline) }));
        break;
      case "table":
        children.push(table(b));
        children.push(new Paragraph({ spacing: { after: 60 }, children: [] }));
        break;
      case "foot":
        break; // le copyright est en pied de chaque page
    }
  }

  const kindLabel = o.kind === "programme" ? "Programme de formation" : "Syllabus";
  const header = new Header({
    children: [new Paragraph({
      alignment: AlignmentType.LEFT, spacing: { after: 120 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "D9E3E6", space: 4 } },
      children: [
        ...(o.logo ? [new ImageRun({ type: "png", data: o.logo, transformation: { width: 126, height: 21 }, altText: { name: "FormaSwift", title: "Logo FormaSwift", description: "FormaSwift" } }), run("      ", { size: 16 })] : []),
        run(`${kindLabel} | ${o.title}`, { size: 16, color: GREY }),
      ],
    })],
  });
  const footer = new Footer({
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [run(COPYRIGHT, { size: 16, color: GREY })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " sur ", PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: GREY })] }),
    ],
  });

  const doc = new Document({
    creator: "FormaSwift",
    title: `${kindLabel} : ${o.title}`,
    description: `${kindLabel} produit par l'Atelier de conception pédagogique`,
    ...(o.fonts ? { fonts: [{ name: FONT, data: o.fonts.regular as Buffer, bold: o.fonts.bold as Buffer }] } : {}),
    styles: { default: { document: { run: { font: FONT, size: 21, color: ANTH, language: { value: "fr-FR" } } } } },
    numbering: { config: [{ reference: "puces", levels: [0, 1, 2, 3, 4].map((level) => ({ level, format: LevelFormat.BULLET, text: level % 2 ? "◦" : "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 + level * 360, hanging: 240 } } } })) }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, headers: { default: header }, footers: { default: footer }, children }],
  });
  void LIGHT;
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}
