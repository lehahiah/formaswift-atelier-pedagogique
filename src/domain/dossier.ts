/**
 * Dossier de conception pédagogique (G2-18, suite) : le document sous forme de blocs, comme le programme et le syllabus.
 * Deux versions issues du même instantané : concepteur (alertes de conception et note interne comprises) et apprenant
 * (jamais la note interne ni les alertes : T12). La carte des compétences est un bloc « map » ; sa version textuelle suit toujours.
 * Les données absentes sont écrites « Non renseigné » : rien n'est inventé. Domaine pur.
 */
import type { ProjectData } from "./schema.ts";
import { buildSnapshot, formatMinutes, compactList, type Audience } from "./snapshot.ts";
import { buildView, flatten } from "./mindmap/model.ts";
import { renderSvg } from "./mindmap/svg.ts";
import { ACTIVITY_FORMAT_LABELS } from "./scenario.ts";
import { objectiveLevel, smartSummary } from "./objectiveDetails.ts";
import { COPYRIGHT, establishedBy, programmeBlocks, type Block, type DocKind, type Inline } from "./programme.ts";
import type { Organization } from "./mentions.ts";
import type { AdaptationInfo } from "./versions.ts";

const MISSING = "Non renseigné";
const MAX_READABLE_NODES = 40;
const T = (text: string, bold = false): Inline => (bold ? { t: "text", text, bold } : { t: "text", text });
const cell = (lines: string[]): Inline[] => (lines.length ? lines.flatMap((l, i): Inline[] => (i > 0 ? [{ t: "br" }, T(l)] : [T(l)])) : [T(MISSING)]);
const nbsp = (s: string) => s.replace(/ /g, " ");

export const DOSSIER_LABEL: Record<Audience, string> = { concepteur: "Version concepteur", apprenant: "Version apprenant" };

export function dossierBlocks(data: ProjectData, audience: Audience, generatedAt = new Date().toISOString(), org: Organization = {}): Block[] {
  const tree = flatten(buildView(data).roots).map((n) => ({ id: n.id, label: n.label, depth: n.depth }));
  const s = buildSnapshot(data, { audience, generatedAt, competencyTree: tree });
  const fmt = new Map(data.entities.activities.map((a) => [a.id, a.format ? ACTIVITY_FORMAT_LABELS[a.format] : ""]));
  const dur = (m: number | null) => nbsp(formatMinutes(m));
  const total = `${nbsp(s.totals.durationLabel)}${s.totals.durationComplete ? "" : " (total partiel : au moins une durée inconnue)"}`;
  const B: Block[] = [];
  const apprenant = audience === "apprenant";

  B.push({ t: "kicker", text: `Dossier de conception pédagogique, ${DOSSIER_LABEL[audience].toLowerCase()}` });
  B.push({ t: "title", text: s.project.title });
  B.push({ t: "p", inline: establishedBy(org) });

  B.push({ t: "h", text: "Fiche de présentation" });
  const rows: [string, string][] = [
    ["Public visé", s.project.audience ?? MISSING],
    ["Besoin professionnel", s.project.need ?? MISSING],
    ["Durée cible", s.project.durationTargetMin === null ? MISSING : dur(s.project.durationTargetMin)],
    ["Durée prévue (activités)", total],
    ["Objectifs", String(s.totals.objectives)],
    ...(apprenant ? [] : ([
      ["Couverture prévue", `Objectifs avec activité : ${s.totals.coverageActivities} ; avec évaluation : ${s.totals.coverageAssessments}`],
      ["Statut du document", s.status === "brouillon" || !s.totals.durationComplete ? "Brouillon : des éléments sont incomplets (voir les alertes)" : "Complet pour les données saisies"],
    ] as [string, string][])),
    ["Généré le", new Date(generatedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })],
  ];
  B.push({ t: "table", headers: ["Rubrique", "Contenu"], rows: rows.map(([k, v]) => [[T(k, true)], [T(v)]]) });
  if (!apprenant && s.warnings.length > 0) {
    B.push({ t: "h", text: "Alertes de conception" });
    B.push({ t: "ul", items: s.warnings.map((w) => ({ depth: 0, inline: [T(w.message)] })) });
  }
  if (!apprenant && s.internalNote) {
    B.push({ t: "h", text: "Note interne du concepteur" });
    B.push({ t: "p", inline: [T(s.internalNote)] });
  }

  B.push({ t: "h", text: apprenant ? "Ce que vous saurez faire" : "Compétences et objectifs" });
  if (s.objectives.length === 0) B.push({ t: "p", inline: [T(MISSING)] });
  else if (apprenant) B.push({ t: "ul", items: s.objectives.map((o) => {
    // version apprenant : une phrase lisible, avec les conditions et « comment saurez-vous que c'est acquis ? » quand ils sont écrits (G2-25)
    const full = data.entities.objectives.find((x) => x.id === o.id);
    return { depth: 0, inline: [T(o.label, true),
      ...(full?.conditions ? [{ t: "br" } as Inline, T(`Dans quelles conditions : ${full.conditions}`)] : []),
      ...(full?.successCriterion ? [{ t: "br" } as Inline, T(`Comment saurez-vous que c'est acquis ? ${full.successCriterion}`)] : [])] };
  }) });
  else B.push({ t: "table", headers: ["Objectif", "Conditions et critère de réussite", "Niveau", "SMART", "Activités liées"], rows: s.objectives.map((o) => {
    const full = data.entities.objectives.find((x) => x.id === o.id)!;
    const lv = objectiveLevel(full), sm = smartSummary(full);
    return [
      [T(o.label), ...(o.competencies.length ? [{ t: "br" } as Inline, T(`Compétence : ${o.competencies.join(", ")}`)] : [])],
      [T("Conditions : ", true), T(full.conditions ?? MISSING), { t: "br" }, T("Critère : ", true), T(full.successCriterion ?? MISSING)],
      [T(lv ? `${lv.level} · ${lv.name}` : MISSING)],
      [T(`${sm.checked} sur 5${sm.missing.length ? ` (à revoir : ${sm.missing.join(", ")})` : ""}`)],
      cell(compactList(o.activities)),
    ];
  }) });

  B.push({ t: "h", text: "Carte des compétences" });
  if (tree.length > 0) {
    B.push({ t: "map", svg: renderSvg(data), alt: `Carte des compétences du projet ${s.project.title} : ${tree.map((c) => c.label).join(" ; ")}.` });
    if (tree.length > MAX_READABLE_NODES) B.push({ t: "p", muted: true, inline: [T(`La carte compte ${tree.length} nœuds : trop dense pour tenir lisiblement sur une page. La version textuelle ci-dessous est complète.`)] });
    B.push({ t: "h", text: "Version textuelle de la carte" });
    B.push({ t: "ul", items: tree.map((c) => ({ depth: Math.min(c.depth, 4), inline: [T(c.label)] })) });
  } else B.push({ t: "p", inline: [T(MISSING)] });

  B.push({ t: "h", text: "Progression pédagogique" });
  if (s.progression.length === 0) B.push({ t: "p", inline: [T(MISSING)] });
  else B.push({ t: "table", headers: ["Séquence", "Objectifs travaillés", "Activités", "Durée"], rows: [
    ...s.progression.map((p) => [[T(p.title)], cell(p.objectives), cell(compactList(p.activities, 6)), [T(nbsp(p.durationText))]]),
    [[T("Total", true)], [T("")], [T("")], [T(nbsp(s.totals.durationLabel) + (s.totals.durationComplete ? "" : " (partiel)"), true)]],
  ] });
  if (s.paths.length > 0) {
    B.push({ t: "p", muted: true, inline: [T("Les durées des alternatives ne s'additionnent pas : chaque parcours a sa propre durée.")] });
    B.push({ t: "table", headers: ["Parcours", "Activités", "Durée"], rows: s.paths.map((p, i) => [[T(`Parcours ${i + 1}`)], cell(p.activities), [T(`${dur(p.durationMin)}${p.complete ? "" : " (partiel)"}`)]]) });
  }

  B.push({ t: "h", text: "Déroulé pédagogique" });
  if (s.deroule.length === 0) B.push({ t: "p", inline: [T(MISSING)] });
  else B.push({ t: "table", headers: ["Repère", "Activité", "Format", "Objectifs", "Évaluation"], rows: s.deroule.map((r) => [
    [T(nbsp(r.repere))], [T(r.activityTitle, true), { t: "br" }, T(`${r.sequenceTitle}, ${dur(r.durationMin)}`)], [T(fmt.get(r.activityId) || "à préciser")], cell(r.objectives), cell(r.assessments.length ? r.assessments : ["Aucune évaluation intégrée"]),
  ]) });

  B.push({ t: "h", text: "Ressources nécessaires" });
  if (s.resources.length === 0) B.push({ t: "p", inline: [T("Aucune ressource déclarée.")] });
  else B.push({ t: "table", headers: ["Ressource", "Utilisée dans"], rows: s.resources.map((r) => [[T(r.title)], cell(compactList(r.usedIn, 6))]) });

  B.push({ t: "h", text: "Modalités d'évaluation" });
  if (s.assessments.length === 0) B.push({ t: "p", inline: [T("Aucune évaluation déclarée.")] });
  else B.push({ t: "table", headers: ["Évaluation", "Intégrée à", "Objectifs évalués", "Critères observables"], rows: s.assessments.map((e, i) => [[T(`Évaluation ${i + 1}`, true), ...(e.methods.length ? [{ t: "br" as const }, T(e.methods.join(", "))] : [])], [T(e.where)], cell(e.objectives), cell(e.criteria.length ? e.criteria : ["Aucun critère"])]) });

  B.push({ t: "p", muted: true, inline: [T("Les durées indiquées sont indicatives. Ce document ne constitue ni une convention, ni un contrat, ni une attestation de conformité.")] });
  B.push({ t: "foot", text: COPYRIGHT });
  return B;
}

/** Les quatre documents produits : programme, syllabus, dossier de conception concepteur ou apprenant. */
export type AnyDocKind = DocKind | Audience;
export const isDossier = (k: AnyDocKind): k is Audience => k === "concepteur" || k === "apprenant";
export function documentBlocks(data: ProjectData, org: Organization, kind: AnyDocKind, generatedAt?: string, adaptation?: AdaptationInfo): Block[] {
  const B = isDossier(kind) ? dossierBlocks(data, kind, generatedAt, org) : programmeBlocks(data, org, kind);
  return adaptation ? withAdaptation(B, kind, adaptation) : B;
}

/**
 * Version adaptée à un groupe (G2-31) : chaque document l'indique sous « Établi par ». Le syllabus et le dossier concepteur
 * ajoutent la section « Adaptations au groupe » (analyse des besoins, écarts avec la référence et leur justification) ;
 * le programme et le dossier apprenant, remis au public, ne portent que la mention de version.
 */
function withAdaptation(blocks: Block[], kind: AnyDocKind, a: AdaptationInfo): Block[] {
  const B = [...blocks];
  const at = B.findIndex((b) => b.t === "p" && b.inline.some((x) => x.t === "text" && x.text === "Établi par : "));
  B.splice(at < 0 ? 2 : at + 1, 0, { t: "p", inline: [T("Version adaptée : ", true), T(a.version)] });
  if (kind !== "syllabus" && kind !== "concepteur") return B;
  const section: Block[] = [{ t: "h", text: "Adaptations au groupe" }];
  section.push({ t: "p", inline: [T("Analyse des besoins : ", true), T(a.needs ?? MISSING)] });
  if (a.items.length === 0) section.push({ t: "p", muted: true, inline: [T("Aucun écart avec la version de référence.")] });
  else {
    section.push({ t: "p", muted: true, inline: [T("Écarts avec la version de référence :")] });
    const fr = (t: string) => t.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»");
    section.push({ t: "ul", items: a.items.map((x) => ({ depth: 0, inline: [T(fr(x.text)), ...(x.why ? [T(". Pourquoi : ", true), T(x.why)] : [])] })) });
  }
  const foot = B.findIndex((b) => b.t === "foot");
  B.splice(foot < 0 ? B.length : foot, 0, ...section);
  return B;
}
