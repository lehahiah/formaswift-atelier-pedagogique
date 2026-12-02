/**
 * Export Word du programme de formation et du syllabus (G2-18) : docx, côté navigateur ou Node, à partir du même modèle de blocs que l'aperçu.
 * Charte FormaSwift V1.4 : Manrope, turquoise profond pour les titres et en-têtes de tableau (texte blanc), rose en barre seulement, jamais en texte ;
 * pas d'italique ; mention de copyright en pied de chaque page ; titres et tableaux natifs, en-têtes de tableau répétés.
 * Ne dépend ni de Next ni de React ; chargé à la demande par l'interface (la bibliothèque est lourde).
 */
import {
  AlignmentType, BorderStyle, Document, FrameAnchorType, Footer, Header, HeadingLevel, HorizontalPositionRelativeFrom, ImageRun, LevelFormat, Packer, PageNumber, Paragraph, SectionType, ShadingType,
  Table, TableCell, TableRow, TextRun, TextWrappingType, VerticalPositionRelativeFrom, WidthType,
} from "docx";
import { COPYRIGHT, type AnyDocKind, type Block, type Inline } from "../domain/index.ts";

const TURQ = "007A6E", ANTH = "2F3E46", GREY = "65757D", ROSE = "F497AB", ROSE_LIGHT = "FBDDE0", LIGHT = "F6F9FA";
const FONT = "Manrope";
const FULL = 9638; // largeur utile A4 portrait, marges de 2 cm (DXA)

export interface ProgrammeDocxOptions {
  kind: AnyDocKind;
  title: string;
  /** Brouillon : des mentions restent à renseigner ; le document porte un bandeau BROUILLON et ses encadrés « À compléter ». */
  draft: boolean;
  logo?: Uint8Array;
  /** Fond officiel de la page de garde (A4, PNG). Sans lui, pas de page de garde. */
  cover?: Uint8Array;
  /** Lignes d'information en pied de la page de garde (date, public…) ; le copyright y est ajouté. */
  coverMeta?: string[];
  /** Qui établit le document (structure, personne) : rappelé dans l'en-tête de chaque page. */
  establishedBy?: string;
  fonts?: { regular: Uint8Array; bold: Uint8Array };
  /** Carte des compétences rasterisée (PNG), pour le bloc « map » du dossier de conception. Sans elle, la version textuelle seule est produite. */
  map?: { png: Uint8Array; width: number; height: number };
}

const KIND_LABEL: Record<AnyDocKind, string> = { programme: "Programme de formation", syllabus: "Syllabus", concepteur: "Dossier de conception, version concepteur", apprenant: "Dossier de conception, version apprenant" };
const KIND_SUB: Record<AnyDocKind, string> = { programme: "Information du public", syllabus: "Document pédagogique", concepteur: "Atelier de conception pédagogique", apprenant: "Atelier de conception pédagogique" };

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
    "Objectif|Conditions|Critère de réussite|Niveau": [2900, 2600, 2600, 1538],
    "Objectif|Conditions et critère de réussite|Niveau|SMART|Activités liées": [2500, 2900, 1100, 1400, 1738],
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
      case "map":
        if (o.map) children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, keepNext: true, children: [new ImageRun({ type: "png", data: o.map.png, transformation: { width: 600, height: Math.round((600 * o.map.height) / o.map.width) }, altText: { name: "Carte des compétences", title: "Carte des compétences", description: b.alt } })] }));
        break;
      case "foot":
        break; // le copyright est en pied de chaque page
    }
  }

  const kindLabel = KIND_LABEL[o.kind];
  const header = new Header({
    children: [new Paragraph({
      alignment: AlignmentType.LEFT, spacing: { after: 120 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "D9E3E6", space: 4 } },
      children: [
        ...(o.logo ? [new ImageRun({ type: "png", data: o.logo, transformation: { width: 126, height: 21 }, altText: { name: "FormaSwift", title: "Logo FormaSwift", description: "FormaSwift" } }), run("      ", { size: 16 })] : []),
        run(`${kindLabel} | ${o.title}${o.establishedBy ? ` | Établi par ${o.establishedBy}` : ""}`, { size: 16, color: GREY }),
      ],
    })],
  });
  const footer = new Footer({
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [run(COPYRIGHT, { size: 16, color: GREY })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " sur ", PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: GREY })] }),
    ],
  });

  const coverSection = o.cover ? (() => {
    const label = (t: string, color: string = GREY) => new TextRun({ text: t, font: FONT, size: 18, bold: true, color, characterSpacing: 20 });
    // le fond officiel porte déjà la mention de copyright ; elle figure aussi dans le texte alternatif de l'image
    const meta = o.coverMeta ?? [];
    const kind = kindLabel.toUpperCase();
    return {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1077, right: 1134 } } },
      children: [
        // fond officiel plein page, derrière le texte
        new Paragraph({ children: [new ImageRun({ type: "png", data: o.cover, transformation: { width: 794, height: 1123 }, altText: { name: "Fond de couverture", title: "Page de garde FormaSwift", description: `Page de garde FormaSwift : ${kind.toLowerCase()} ${o.title}. ${COPYRIGHT}` },
          floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 }, behindDocument: true, allowOverlap: true, wrap: { type: TextWrappingType.NONE } } })] }),
        new Paragraph({ spacing: { before: 4700, after: 100 }, children: [label(kind, TURQ)] }),
        new Paragraph({ spacing: { after: 300 }, indent: { right: 8560 }, border: { bottom: { style: BorderStyle.SINGLE, size: 36, color: ROSE, space: 1 } }, children: [] }),
        new Paragraph({ spacing: { after: 500, line: 900, lineRule: "exact" }, children: [run(o.title, { bold: true, size: 64, color: ANTH })] }),
        new Paragraph({ spacing: { after: 100 }, children: [run(KIND_SUB[o.kind], { size: 32, color: GREY })] }),
        ...meta.map((m, i) => new Paragraph({
          frame: { type: "absolute", position: { x: 1077, y: 14250 + i * 330 }, width: 8200, height: 300, anchor: { horizontal: FrameAnchorType.PAGE, vertical: FrameAnchorType.PAGE } },
          children: i === 0 ? [label(m)] : [run(m, { size: 20, color: GREY })],
        })),
        // paragraphe ordinaire en fin de section : il porte la rupture de section (un paragraphe encadré ne peut pas le faire)
        new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: "exact" }, children: [] }),
      ],
    };
  })() : null;

  const doc = new Document({
    creator: "FormaSwift",
    title: `${kindLabel} : ${o.title}`,
    description: `${kindLabel} produit par l'Atelier de conception pédagogique`,
    ...(o.fonts ? { fonts: [{ name: FONT, data: o.fonts.regular as Buffer, bold: o.fonts.bold as Buffer }] } : {}),
    styles: { default: { document: { run: { font: FONT, size: 21, color: ANTH, language: { value: "fr-FR" } } } } },
    numbering: { config: [{ reference: "puces", levels: [0, 1, 2, 3, 4].map((level) => ({ level, format: LevelFormat.BULLET, text: level % 2 ? "◦" : "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 + level * 360, hanging: 240 } } } })) }] },
    sections: [
      ...(coverSection ? [coverSection] : []),
      { properties: { ...(coverSection ? { type: SectionType.NEXT_PAGE } : {}), page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, headers: { default: header }, footers: { default: footer }, children },
    ],
  });
  void LIGHT;
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}
