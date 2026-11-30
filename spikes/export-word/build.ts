/**
 * Export Word (G1-03) : docx 9.x, à partir de l'instantané commun.
 * Titres natifs, tableaux natifs (en-têtes répétés), carte en image avec texte alternatif + liste équivalente.
 */
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, PageOrientation,
  Packer, PageNumber, Paragraph, SectionType, Table, TableCell, TableRow, TextRun, WidthType, ShadingType,
  FrameAnchorType, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType,
} from "docx";
import { compactList, coverText, formatMinutes, type Snapshot } from "../data-model/src/index.ts";
import { CHARTE, LOGO_RATIO } from "../shared/charte.ts";

export const COPYRIGHT = "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.";
// Palette de la charte FormaSwift V1.4 (prototype à valider). Turquoise profond pour le texte, rose jamais pour du texte.
const TURQ = CHARTE.turquoiseProfond, ANTH = CHARTE.anthracite, LIGHT = CHARTE.fondGris, GREY = CHARTE.grisTexte, ROSE = CHARTE.rose;
const FONT = "Manrope";
const MISSING = "Non renseigné";

const run = (text: string, o: { bold?: boolean; size?: number; color?: string; italics?: boolean } = {}) =>
  new TextRun({ text, font: FONT, size: o.size ?? 21, bold: o.bold, color: o.color ?? ANTH, italics: o.italics });
const para = (text: string, o: { bold?: boolean; italics?: boolean; after?: number; keepNext?: boolean } = {}) =>
  new Paragraph({ keepNext: o.keepNext, spacing: { after: o.after ?? 120 }, children: [run(text, o)] });
const bullets = (items: string[], level = 0) =>
  items.map((t) => new Paragraph({ numbering: { reference: "puces", level }, spacing: { after: 40 }, children: [run(t)] }));

const border = { style: BorderStyle.SINGLE, size: 4, color: CHARTE.grisTexte };
const borders = { top: border, bottom: border, left: border, right: border };

function cell(lines: string[] | string, width: number, header = false): TableCell {
  const arr = Array.isArray(lines) ? lines : [lines];
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: header ? { type: ShadingType.CLEAR, fill: TURQ, color: "auto" } : undefined,
    children: (arr.length ? arr : [MISSING]).map((t) => new Paragraph({ spacing: { after: 20 }, children: [run(t || MISSING, { bold: header, color: header ? "FFFFFF" : ANTH, size: header ? 20 : 20 })] })),
  });
}

function table(headers: string[], widths: number[], rows: (string[] | string)[][], total?: string[]): Table {
  const sum = widths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: sum, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) => cell(h, widths[i]!, true)) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, widths[i]!)) })),
      ...(total ? [new TableRow({ cantSplit: true, children: total.map((c, i) => new TableCell({ width: { size: widths[i]!, type: WidthType.DXA }, borders, margins: { top: 60, bottom: 60, left: 100, right: 100 }, shading: { type: ShadingType.CLEAR, fill: LIGHT, color: "auto" }, children: [new Paragraph({ children: [run(c, { bold: true, size: 20 })] })] })) })] : []),
    ],
  });
}

const h1 = (t: string) => new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, spacing: { before: 280, after: 140 }, children: [run(t, { bold: true, size: 34, color: TURQ })] });
const h2 = (t: string) => new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 200, after: 100 }, children: [run(t, { bold: true, size: 24 })] });

function footer(): Footer {
  return new Footer({
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [run(COPYRIGHT, { size: 16, color: GREY })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " sur ", PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: GREY })] }),
    ],
  });
}
function header(s: Snapshot): Header {
  return new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(`FormaSwift | Atelier de conception pédagogique | ${s.audience === "apprenant" ? "Version apprenant" : "Version concepteur"}`, { size: 16, color: GREY })] })] });
}

export interface WordInput { cover?: Uint8Array; snapshot: Snapshot; map: { png: Uint8Array; width: number; height: number }; fonts?: { regular: Uint8Array; bold: Uint8Array } }

export async function buildDocx({ snapshot: s, map, fonts, cover }: WordInput): Promise<Uint8Array> {
  const portrait = { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } };
  const landscape = { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } };
  const W = 9638; // largeur utile portrait (DXA)
  const WL = 14570; // largeur utile paysage

  const status = s.status === "brouillon" || !s.totals.durationComplete ? "Brouillon : des éléments sont incomplets (voir les alertes)" : "Complet pour les données saisies";
  const fiche: Paragraph | Table = table(
    ["Rubrique", "Contenu"], [2800, W - 2800],
    [
      ["Intitulé", s.project.title],
      ["Public visé", s.project.audience ?? MISSING],
      ["Besoin professionnel", s.project.need ?? MISSING],
      ["Durée cible", s.project.durationTargetMin === null ? MISSING : formatMinutes(s.project.durationTargetMin)],
      ["Durée prévue (activités)", `${s.totals.durationLabel}${s.totals.durationComplete ? "" : " (total partiel : au moins une durée inconnue)"}`],
      ["Objectifs", String(s.totals.objectives)],
      ["Couverture prévue", `Objectifs avec activité : ${s.totals.coverageActivities} ; avec évaluation : ${s.totals.coverageAssessments}`],
      ["Statut du document", status],
      ["Généré le", s.generatedAt.slice(0, 10)],
    ],
  );


  const ct = coverText(s);
  const label = (t: string, color: string = GREY) => new TextRun({ text: t, font: FONT, size: 18, bold: true, color, characterSpacing: 20 });
  const coverChildren: (Paragraph | Table)[] = [
    // fond officiel plein page, derrière le texte
    new Paragraph({ children: [new ImageRun({ type: "png", data: cover!, transformation: { width: 794, height: 1123 }, altText: { name: "Fond de couverture", title: "Page de garde FormaSwift", description: ct.alt },
      floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 }, behindDocument: true, allowOverlap: true, wrap: { type: TextWrappingType.NONE } } })] }),
    new Paragraph({ spacing: { before: 4700, after: 100 }, children: [label(ct.kicker, TURQ)] }),
    new Paragraph({ spacing: { after: 300 }, indent: { right: 8560 }, border: { bottom: { style: BorderStyle.SINGLE, size: 36, color: ROSE, space: 1 } }, children: [] }),
    new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 500, line: 900, lineRule: "exact" }, children: [run(ct.title, { bold: true, size: 80, color: ANTH })] }),
    new Paragraph({ spacing: { after: 100 }, children: [run(ct.subtitle, { size: 32, color: GREY })] }),
    // métadonnées en pied de couverture, ancrées sur la page
    ...ct.meta.map((m, i) => new Paragraph({
      frame: { type: "absolute", position: { x: 1077, y: 14500 + i * 330 }, width: 8200, height: 300, anchor: { horizontal: FrameAnchorType.PAGE, vertical: FrameAnchorType.PAGE } },
      children: i === 0 ? [label(m)] : [run(m, { size: 20, color: GREY })],
    })),
    // paragraphe ordinaire en fin de section : il porte la rupture de section (un paragraphe encadré ne peut pas le faire)
    new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: "exact" }, children: [] }),
  ];

  const intro: (Paragraph | Table)[] = [
    h1("Fiche de présentation"),
    fiche,
    ...(s.audience === "concepteur" && s.warnings.length
      ? [h2("Alertes de conception"), ...bullets(s.warnings.map((w) => w.message))]
      : []),
    ...(s.internalNote ? [h2("Note interne du concepteur"), para(s.internalNote)] : []),
    h1("Compétences et objectifs"),
    h2("Arborescence des compétences"),
    ...s.competencies.flatMap((c) => bullets([c.label], Math.min(c.depth, 4))),
    h2("Objectifs pédagogiques"),
    table(["Réf.", "Objectif", "Compétence", "Activités liées"], [800, 3438, 2400, 3000],
      s.objectives.map((o) => [o.id, o.label, o.competencies, o.activities.length ? compactList(o.activities) : [MISSING]])),
    h1("Carte mentale des compétences"),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [new ImageRun({
        type: "png", data: map.png,
        transformation: { width: 600, height: Math.round((600 * map.height) / map.width) },
        altText: { name: "Carte mentale", title: "Carte mentale des compétences", description: `Carte des compétences du projet ${s.project.title} : ${s.competencies.map((c) => c.label).join(" ; ")}. La liste ci-dessous en donne la version textuelle équivalente.` },
      })],
    }),
    h2("Version textuelle équivalente de la carte"),
    ...s.competencies.flatMap((c) => bullets([c.label], Math.min(c.depth, 4))),
    h1("Progression pédagogique"),
    table(["Séquence", "Objectifs travaillés", "Activités", "Durée"], [1900, 3300, 3138, 1300],
      s.progression.map((p) => [p.title, p.objectives, compactList(p.activities, 6), p.durationText]),
      ["Total", "", "", `${s.totals.durationLabel}${s.totals.durationComplete ? "" : " (partiel)"}`]),
    ...(s.paths.length ? [h2("Parcours alternatifs"), para("Les durées des alternatives ne s'additionnent pas : chaque parcours a sa propre durée.", { keepNext: true }), table(["Parcours", "Activités", "Durée"], [1500, 6338, 1800], s.paths.map((p, i) => [`Parcours ${i + 1}`, p.activities, `${formatMinutes(p.durationMin)}${p.complete ? "" : " (partiel)"}`]))] : []),
  ];

  const deroule: (Paragraph | Table)[] = [
    h1("Déroulé pédagogique"),
    para("Les colonnes consigne détaillée et intervention du formateur ne sont pas modélisées dans le jeu de données T01 : elles sont à compléter.", { italics: true }),
    table(["Repère", "Durée", "Séquence", "Objectif(s)", "Activité", "Ressources", "Évaluation (critères)"], [2000, 1000, 1400, 2900, 2800, 2270, 2200],
      s.deroule.map((r) => [r.repere, formatMinutes(r.durationMin), r.sequenceTitle, r.objectives, r.activityTitle, r.resources, r.assessments.length ? r.assessments : ["Aucune évaluation intégrée"]]),
      ["Total", s.totals.durationLabel + (s.totals.durationComplete ? "" : " (partiel)"), "", "", "", "", ""]),
  ];

  const end: (Paragraph | Table)[] = [
    h1("Ressources nécessaires"),
    para(`${s.totals.distinctResources} ressource(s) distincte(s), chacune comptée une seule fois même si elle sert plusieurs activités.`),
    table(["Ressource", "Utilisée dans", "Usages"], [3300, 5138, 1200], s.resources.map((r) => [r.title, r.usedIn.length ? compactList(r.usedIn, 6) : [MISSING], String(r.usedIn.length)])),
    h1("Modalités d'évaluation"),
    table(["Évaluation", "Intégrée à", "Objectifs évalués", "Critères observables"], [1500, 2500, 2800, 2838],
      s.assessments.map((e) => [e.id, e.where, e.objectives, e.criteria.length ? e.criteria : ["Aucun critère"]])),
    para(" "),
    para("Les durées indiquées sont indicatives. Ce document ne constitue ni une convention, ni un contrat, ni une attestation de conformité.", { italics: true }),
  ];

  const common = { headers: { default: header(s) }, footers: { default: footer() } };
  const doc = new Document({
    creator: "FormaSwift",
    title: s.project.title,
    description: "Dossier de conception pédagogique (G1)",
    ...(fonts ? { fonts: [{ name: FONT, data: fonts.regular as Buffer, bold: fonts.bold as Buffer }] } : {}),
    styles: { default: { document: { run: { font: FONT, size: 21, language: { value: "fr-FR" } } } } },
    numbering: {
      config: [{ reference: "puces", levels: [0, 1, 2, 3, 4].map((level) => ({ level, format: LevelFormat.BULLET, text: level % 2 ? "◦" : "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 + level * 360, hanging: 240 } } } })) }],
    },
    sections: [
      { properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1077, right: 1134 } } }, children: coverChildren },
      { properties: { ...portrait, type: SectionType.NEXT_PAGE }, ...common, children: intro },
      { properties: { ...landscape, type: SectionType.NEXT_PAGE }, ...common, children: deroule },
      { properties: { ...portrait, type: SectionType.NEXT_PAGE }, ...common, children: end },
    ],
  });
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}
