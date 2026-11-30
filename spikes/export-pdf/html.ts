import { compactList, coverText, formatMinutes, type Snapshot } from "../data-model/src/index.ts";

export const COPYRIGHT = "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const MISSING = "Non renseigné";
const list = (xs: string[]) => (xs.length ? xs.map(esc).join("<br>") : MISSING);
const partial = (s: Snapshot) => (s.totals.durationComplete ? "" : " (partiel)");

/**
 * Gabarit HTML sémantique (titres, tableaux avec <th scope>, figure + figcaption + alt) imprimé par Chromium.
 * Même instantané que le Word : les totaux ne peuvent pas diverger.
 */
export function renderHtml(s: Snapshot, mapSvg: string, fontCss = "", coverDataUrl = ""): string {
  const ct = coverText(s);
  const status = s.status === "brouillon" || !s.totals.durationComplete ? "Brouillon : des éléments sont incomplets (voir les alertes)" : "Complet pour les données saisies";
  const t = (head: string[], rows: string[][], foot?: string[]) =>
    `<table><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody>${foot ? `<tfoot><tr>${foot.map((c) => `<td>${esc(c)}</td>`).join("")}</tr></tfoot>` : ""}</table>`;
  const tree = (ls: Snapshot["competencies"]) => `<ul>${ls.map((c) => `<li style="margin-left:${c.depth * 14}px">${esc(c.label)}</li>`).join("")}</ul>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(s.project.title)}</title>
<meta name="author" content="FormaSwift"><meta name="description" content="Dossier de conception pédagogique (G1)">
<style>
  ${fontCss}
  @page { size: A4; margin: 18mm 17mm 22mm 17mm;
    @top-right { content: "FormaSwift | Atelier de conception pédagogique | ${s.audience === "apprenant" ? "Version apprenant" : "Version concepteur"}"; font: 7pt Manrope, sans-serif; color: #65757d; }
    @bottom-center { content: "${COPYRIGHT}\\A Page " counter(page) " sur " counter(pages); white-space: pre; text-align: center; font: 7pt Manrope, sans-serif; color: #65757d; } }
  @page cover { margin: 0; @top-right { content: none; } @bottom-center { content: none; } }
  @page landscape { size: A4 landscape; }
  body { font-family: Manrope, Inter, "DejaVu Sans", Arial, sans-serif; color: #2f3e46; font-size: 10.5pt; line-height: 1.35; }
  .cover { page: cover; position: relative; width: 210mm; height: 296.8mm; overflow: hidden; break-after: page; }
  .cover > img { position: absolute; left: 0; top: 0; width: 210mm; height: 297mm; }
  .cover .flow { position: absolute; left: 19mm; top: 105mm; }
  .kicker { font-weight: 700; font-size: 10pt; letter-spacing: 0.1em; color: #007a6e; margin: 0 0 3mm; }
  .cover .bar { width: 20mm; border-bottom: 1.6mm solid #f497ab; margin: 0 0 7mm; border-radius: 1mm; }
  h1.title { color: #2f3e46; font-size: 40pt; line-height: 1.1; margin: 0 0 11mm; max-width: 165mm; }
  .subtitle { font-size: 15pt; color: #65757d; margin: 0; }
  .cover .meta { position: absolute; left: 19mm; top: 262mm; font-size: 10pt; color: #65757d; line-height: 1.45; }
  .cover .meta .l { font-weight: 700; font-size: 9pt; letter-spacing: 0.04em; }
  h2 { color: #007a6e; font-size: 17pt; margin: 8mm 0 3mm; break-after: avoid; }
  h3 { font-size: 11.5pt; margin: 5mm 0 2mm; break-after: avoid; }
  table { border-collapse: collapse; width: 100%; margin: 2mm 0 4mm; }
  th { background: #007a6e; color: #fff; text-align: left; font-size: 9pt; }
  th, td { border: 0.4pt solid #65757d; padding: 2mm 2.4mm; vertical-align: top; }
  thead { display: table-header-group; } tr { break-inside: avoid; }
  tfoot td { background: #f6f9fa; font-weight: 700; }
  .land td:nth-child(-n+2) { white-space: nowrap; }
  .land { page: landscape; break-before: page; }
  .newpage { break-before: page; }
  figure { margin: 3mm 0; text-align: center; } figure svg { max-width: 100%; height: auto; }
  figcaption { font-size: 8.5pt; color: #65757d; }
  .note { font-style: italic; }
  ul { margin: 1mm 0 3mm; padding-left: 5mm; }
</style></head><body>
<section class="cover" aria-label="Page de garde">${coverDataUrl ? `<img src="${coverDataUrl}" alt="${esc(ct.alt)}">` : ""}
<div class="flow"><p class="kicker">${esc(ct.kicker)}</p><div class="bar"></div><h1 class="title">${esc(s.project.title)}</h1><p class="subtitle">${esc(ct.subtitle)}</p></div>
<div class="meta">${ct.meta.map((m, i) => `<div class="${i === 0 ? "l" : ""}">${esc(m)}</div>`).join("")}</div></section>
<p class="note">Document généré automatiquement à partir des données du projet (cas fictif T01).</p>
<main>
<h2>Fiche de présentation</h2>
${t(["Rubrique", "Contenu"], [
  ["Intitulé", esc(s.project.title)], ["Public visé", esc(s.project.audience ?? MISSING)], ["Besoin professionnel", esc(s.project.need ?? MISSING)],
  ["Durée cible", s.project.durationTargetMin === null ? MISSING : formatMinutes(s.project.durationTargetMin)],
  ["Durée prévue (activités)", `${s.totals.durationLabel}${s.totals.durationComplete ? "" : " (total partiel : au moins une durée inconnue)"}`],
  ["Objectifs", String(s.totals.objectives)],
  ["Couverture prévue", `Objectifs avec activité : ${s.totals.coverageActivities} ; avec évaluation : ${s.totals.coverageAssessments}`],
  ["Statut du document", status], ["Généré le", s.generatedAt.slice(0, 10)],
])}
${s.audience === "concepteur" && s.warnings.length ? `<h3>Alertes de conception</h3><ul>${s.warnings.map((w) => `<li>${esc(w.message)}</li>`).join("")}</ul>` : ""}
${s.internalNote ? `<h3>Note interne du concepteur</h3><p>${esc(s.internalNote)}</p>` : ""}
<h2>Compétences et objectifs</h2>
<h3>Arborescence des compétences</h3>${tree(s.competencies)}
<h3>Objectifs pédagogiques</h3>
${t(["Réf.", "Objectif", "Compétence", "Activités liées"], s.objectives.map((o) => [esc(o.id), esc(o.label), list(o.competencies), list(compactList(o.activities))]))}
<h2>Carte mentale des compétences</h2>
<figure role="img" aria-label="Carte mentale des compétences. La liste ci-dessous en donne la version textuelle équivalente.">${mapSvg}<figcaption>Carte mentale des compétences (la version textuelle équivalente suit).</figcaption></figure>
<h3>Version textuelle équivalente de la carte</h3>${tree(s.competencies)}
<h2>Progression pédagogique</h2>
${t(["Séquence", "Objectifs travaillés", "Activités", "Durée"], s.progression.map((p) => [esc(p.title), list(p.objectives), list(compactList(p.activities, 6)), p.durationText]), ["Total", "", "", `${s.totals.durationLabel}${partial(s)}`])}
${s.paths.length ? `<h3>Parcours alternatifs</h3><p style="break-after: avoid">Les durées des alternatives ne s'additionnent pas : chaque parcours a sa propre durée.</p>${t(["Parcours", "Activités", "Durée"], s.paths.map((p, i) => [`Parcours ${i + 1}`, list(p.activities), `${formatMinutes(p.durationMin)}${p.complete ? "" : " (partiel)"}`]))}` : ""}
<section class="land"><h2 style="margin-top:0">Déroulé pédagogique</h2>
<p class="note">Les colonnes consigne détaillée et intervention du formateur ne sont pas modélisées dans le jeu de données T01 : elles sont à compléter.</p>
${t(["Repère", "Durée", "Séquence", "Objectif(s)", "Activité", "Ressources", "Évaluation (critères)"], s.deroule.map((r) => [esc(r.repere), formatMinutes(r.durationMin), esc(r.sequenceTitle), list(r.objectives), esc(r.activityTitle), list(r.resources), r.assessments.length ? list(r.assessments) : "Aucune évaluation intégrée"]), ["Total", s.totals.durationLabel + partial(s), "", "", "", "", ""])}
</section>
<section class="newpage"><h2 style="margin-top:0">Ressources nécessaires</h2>
<p>${s.totals.distinctResources} ressource(s) distincte(s), chacune comptée une seule fois même si elle sert plusieurs activités.</p>
${t(["Ressource", "Utilisée dans", "Usages"], s.resources.map((r) => [esc(r.title), list(compactList(r.usedIn, 6)), String(r.usedIn.length)]))}
<h2>Modalités d'évaluation</h2>
${t(["Évaluation", "Intégrée à", "Objectifs évalués", "Critères observables"], s.assessments.map((e) => [esc(e.id), esc(e.where), list(e.objectives), e.criteria.length ? list(e.criteria) : "Aucun critère"]))}
<p class="note">Les durées indiquées sont indicatives. Ce document ne constitue ni une convention, ni un contrat, ni une attestation de conformité.</p></section>
</main></body></html>`;
}
