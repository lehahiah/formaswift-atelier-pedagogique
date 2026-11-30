/**
 * Option B : @react-pdf/renderer (sans JSX, via createElement). Même instantané que l'option A.
 * Sert à COMPARER les moteurs : tableaux dessinés à la main (pas de balisage table), polices PDF standard.
 */
import { createElement as h, type ReactNode } from "react";
import { Document, Font, Image, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { compactList, coverText, formatMinutes, type Snapshot } from "../data-model/src/index.ts";
import { COPYRIGHT } from "./html.ts";

Font.registerHyphenationCallback((w) => [w]); // pas de césure automatique
const dataUrl = (u: Uint8Array) => { let b = ""; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode(...u.subarray(i, i + 0x8000)); return `data:font/ttf;base64,${btoa(b)}`; };
let fam = "Helvetica", famBold = "Helvetica-Bold";
const B = (): { fontFamily: string; fontWeight?: number } => (fam === "Manrope" ? { fontFamily: fam, fontWeight: 700 } : { fontFamily: famBold });
export function useManrope(f: { regular: Uint8Array; bold: Uint8Array }) {
  Font.register({ family: "Manrope", fonts: [{ src: dataUrl(f.regular), fontWeight: 400 }, { src: dataUrl(f.bold), fontWeight: 700 }] });
  fam = "Manrope"; famBold = "Manrope"; st = mk();
}

const C = { turq: "#007A6E", anth: "#2F3E46", line: "#65757D", light: "#F6F9FA", rose: "#F497AB" };
const mk = () => StyleSheet.create({
  page: { paddingTop: 50, paddingBottom: 60, paddingHorizontal: 45, fontSize: 10, color: C.anth, fontFamily: fam },
  title: { fontSize: 28, color: C.anth, ...B(), marginBottom: 6 },
  h2: { fontSize: 17, color: C.turq, ...B(), marginTop: 14, marginBottom: 6 },
  h3: { fontSize: 11, ...B(), marginTop: 8, marginBottom: 4 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: C.line },
  head: { flexDirection: "row", backgroundColor: C.turq },
  cell: { padding: 4, borderRightWidth: 0.5, borderColor: C.line },
  foot: { position: "absolute", bottom: 24, left: 45, right: 45, textAlign: "center", fontSize: 7, color: "#65757D" },
  headTop: { position: "absolute", top: 20, left: 45, right: 45, textAlign: "right", fontSize: 7, color: "#65757D" },
});
let st = mk();

const MISSING = "Non renseigné";
const cellText = (c: string[] | string) => (Array.isArray(c) ? (c.length ? c : [MISSING]) : [c || MISSING]);

function table(head: string[], widths: number[], rows: (string[] | string)[][], total?: string[]): ReactNode {
  const tot = widths.reduce((a, b) => a + b, 0);
  const w = (i: number) => `${(widths[i]! / tot) * 100}%`;
  return h(View, { style: { borderWidth: 0.5, borderColor: C.line, marginBottom: 8 } },
    // en-tête répété à chaque page
    h(View, { style: st.head, fixed: true } as any, ...head.map((x, i) => h(View, { key: x + i, style: [st.cell, { width: w(i) }] }, h(Text, { style: { color: "#fff", ...B(), fontSize: 8.5 } }, x)))),
    ...rows.map((r, ri) => h(View, { key: ri, style: st.row, wrap: false }, ...r.map((c, i) => h(View, { key: i, style: [st.cell, { width: w(i) }] }, ...cellText(c).map((t, k) => h(Text, { key: k }, t)))))),
    total ? h(View, { style: [st.row, { backgroundColor: C.light }] }, ...total.map((c, i) => h(View, { key: i, style: [st.cell, { width: w(i) }] }, h(Text, { style: { ...B() } }, c)))) : null,
  );
}

function toDataUrl(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(bin)}`;
}

/** Élément react-pdf commun aux rendus Node (renderToBuffer) et navigateur (pdf().toBlob()). */
export function reactPdfDocument(s: Snapshot, map: { png: Uint8Array; cover?: Uint8Array }): ReactNode {
  const part = s.totals.durationComplete ? "" : " (partiel)";
  const chrome = (label: string) => [
    h(Text, { key: "t", style: st.headTop, fixed: true }, `FormaSwift | Atelier de conception pédagogique | ${label}`),
    h(Text, { key: "f", style: st.foot, fixed: true, render: ({ pageNumber, totalPages }: { pageNumber: number; totalPages: number }) => `${COPYRIGHT}\nPage ${pageNumber} sur ${totalPages}` } as any),
  ];
  const label = s.audience === "apprenant" ? "Version apprenant" : "Version concepteur";
  const tree = (k: string) => s.competencies.map((c, i) => h(Text, { key: `${k}${i}`, style: { marginLeft: 12 * c.depth } }, `• ${c.label}`));
  const ct = coverText(s);
  const mm = 2.835;
  const coverPage = h(Page, { size: "A4", style: { padding: 0, fontFamily: fam } },
    map.cover ? h(Image, { src: toDataUrl(map.cover), style: { position: "absolute", left: 0, top: 0, width: 595.28, height: 841.5 } }) : null,
    h(View, { style: { position: "absolute", left: 19 * mm, top: 105 * mm, width: 165 * mm } },
      h(Text, { style: { ...B(), fontSize: 10, color: C.turq, letterSpacing: 1, marginBottom: 8 } }, ct.kicker),
      h(View, { style: { width: 20 * mm, borderBottomWidth: 4.5, borderBottomColor: C.rose, marginBottom: 20 } }),
      h(Text, { style: { ...B(), fontSize: 40, lineHeight: 1.1, color: C.anth, marginBottom: 30 } }, ct.title),
      h(Text, { style: { fontSize: 15, color: C.line } }, ct.subtitle)),
    h(View, { style: { position: "absolute", left: 19 * mm, top: 262 * mm } },
      ...ct.meta.map((m, i) => h(Text, { key: i, style: i === 0 ? { ...B(), fontSize: 9, letterSpacing: 0.4, color: C.line, marginBottom: 3 } : { fontSize: 10, color: C.line, marginBottom: 2 } }, m))),
  );
  const doc = h(Document, { title: s.project.title, author: "FormaSwift", language: "fr-FR", subject: "Dossier de conception pédagogique (G1)" } as any,
    coverPage,
    h(Page, { size: "A4", style: st.page },
      ...chrome(label),
      h(Text, { style: { marginBottom: 6 } }, "Dossier de conception pédagogique, généré automatiquement à partir des données du projet (cas fictif T01)."),
      h(Text, { style: st.h2 }, "Fiche de présentation"),
      table(["Rubrique", "Contenu"], [28, 72], [
        ["Intitulé", s.project.title], ["Public visé", s.project.audience ?? MISSING], ["Besoin professionnel", s.project.need ?? MISSING],
        ["Durée cible", s.project.durationTargetMin === null ? MISSING : formatMinutes(s.project.durationTargetMin)],
        ["Durée prévue (activités)", `${s.totals.durationLabel}${s.totals.durationComplete ? "" : " (total partiel : au moins une durée inconnue)"}`],
        ["Objectifs", String(s.totals.objectives)],
        ["Couverture prévue", `Objectifs avec activité : ${s.totals.coverageActivities} ; avec évaluation : ${s.totals.coverageAssessments}`],
        ["Généré le", s.generatedAt.slice(0, 10)],
      ]),
      s.internalNote ? h(View, null, h(Text, { style: st.h3 }, "Note interne du concepteur"), h(Text, null, s.internalNote)) : null,
      h(Text, { style: st.h2 }, "Compétences et objectifs"),
      ...tree("a"),
      table(["Réf.", "Objectif", "Compétence", "Activités liées"], [8, 34, 24, 34], s.objectives.map((o) => [o.id, o.label, o.competencies, compactList(o.activities)])),
      h(Text, { style: st.h2, break: false }, "Carte mentale des compétences"),
      h(Image, { src: toDataUrl(map.png), style: { width: 400, marginBottom: 6 } }),
      h(Text, { style: st.h3 }, "Version textuelle équivalente de la carte"),
      ...tree("b"),
      h(Text, { style: st.h2 }, "Progression pédagogique"),
      table(["Séquence", "Objectifs travaillés", "Activités", "Durée"], [18, 34, 36, 12], s.progression.map((p) => [p.title, p.objectives, compactList(p.activities, 6), p.durationText]), ["Total", "", "", `${s.totals.durationLabel}${part}`]),
      ...(s.paths.length ? [h(Text, { key: "pt", style: st.h3 }, "Parcours alternatifs"), table(["Parcours", "Activités", "Durée"], [16, 64, 20], s.paths.map((p, i) => [`Parcours ${i + 1}`, p.activities, `${formatMinutes(p.durationMin)}${p.complete ? "" : " (partiel)"}`]))] : []),
    ),
    h(Page, { size: "A4", orientation: "landscape", style: st.page },
      ...chrome(label),
      h(Text, { style: st.h2 }, "Déroulé pédagogique"),
      table(["Repère", "Durée", "Séquence", "Objectif(s)", "Activité", "Ressources", "Évaluation (critères)"], [14, 8, 10, 20, 19, 15, 14],
        s.deroule.map((r) => [r.repere, formatMinutes(r.durationMin), r.sequenceTitle, r.objectives, r.activityTitle, r.resources, r.assessments.length ? r.assessments : ["Aucune évaluation intégrée"]]),
        ["Total", s.totals.durationLabel + part, "", "", "", "", ""]),
    ),
    h(Page, { size: "A4", style: st.page },
      ...chrome(label),
      h(Text, { style: st.h2 }, "Ressources nécessaires"),
      h(Text, { style: { marginBottom: 6 } }, `${s.totals.distinctResources} ressource(s) distincte(s), chacune comptée une seule fois même si elle sert plusieurs activités.`),
      table(["Ressource", "Utilisée dans", "Usages"], [33, 55, 12], s.resources.map((r) => [r.title, compactList(r.usedIn, 6), String(r.usedIn.length)])),
      h(Text, { style: st.h2 }, "Modalités d'évaluation"),
      table(["Évaluation", "Intégrée à", "Objectifs évalués", "Critères observables"], [15, 25, 30, 30], s.assessments.map((e) => [e.id, e.where, e.objectives, e.criteria])),
      h(Text, { style: {} }, "Les durées indiquées sont indicatives. Ce document ne constitue ni une convention, ni un contrat, ni une attestation de conformité."),
    ),
  );
  return doc;
}
