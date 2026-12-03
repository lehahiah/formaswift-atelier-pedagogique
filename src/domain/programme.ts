/**
 * Modèle du programme de formation et du syllabus : le document sous forme de blocs, indépendant de l'affichage.
 * Un seul modèle alimente l'aperçu à l'écran, l'impression (PDF) et l'export Word : les trois disent la même chose.
 * Les mentions absentes sont des blocs « gap » (« À compléter ») : rien n'est inventé ni supposé.
 * Domaine pur : aucune dépendance à Next, à React ni à une bibliothèque de document.
 */
import type { ProjectData } from "./schema.ts";
import type { Organization } from "./mentions.ts";
import { scenarioFacts } from "./mentions.ts";
import { computeDuration, computeModality } from "./compute.ts";
import { objectiveLevel } from "./objectiveDetails.ts";
import { ACTIVITY_FORMAT_LABELS, ACTIVITY_FORMAT_PLURALS } from "./scenario.ts";
import { buildView, flatten } from "./mindmap/model.ts";

export const COPYRIGHT = "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.";
export type DocKind = "programme" | "syllabus";
export type Inline = { t: "text"; text: string; bold?: boolean } | { t: "gap"; field: string; label: string } | { t: "tag"; text: string } | { t: "br" };
export type Block =
  | { t: "kicker"; text: string }
  | { t: "title"; text: string }
  | { t: "h"; text: string }
  | { t: "p"; inline: Inline[]; muted?: boolean }
  | { t: "ul"; items: { inline: Inline[]; depth: number }[] }
  | { t: "table"; headers: string[]; rows: Inline[][][] }
  | { t: "map"; svg: string; alt: string }
  | { t: "foot"; text: string };

const has = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
const T = (text: string, bold = false): Inline => (bold ? { t: "text", text, bold } : { t: "text", text });
const gap = (field: string, label: string): Inline => ({ t: "gap", field, label });
/** Texte saisi (plusieurs lignes possibles) ou, à défaut, l'encadré « À compléter ». */
const txt = (v: string | undefined, field: string, label: string): Inline[] =>
  has(v) ? v.split("\n").map((l) => l.trim()).filter(Boolean).flatMap((l, i): Inline[] => (i > 0 ? [{ t: "br" }, T(l)] : [T(l)])) : [gap(field, label)];
const RECOG_TEXT = { none: "Aucune reconnaissance particulière (ni certification, ni attestation).", attestation: "Attestation de fin de formation (pas de certification inscrite au RNCP ou au RS)." } as const;

/** Texte brut d'un enchaînement d'éléments (tests, texte alternatif, recherche). */
export const inlineText = (xs: Inline[]): string => xs.map((x) => (x.t === "text" ? x.text : x.t === "gap" ? `À compléter : ${x.label}` : x.t === "tag" ? x.text : "\n")).join("");
export const blocksGaps = (blocks: Block[]): { field: string; label: string }[] => {
  const out: { field: string; label: string }[] = [];
  const scan = (xs: Inline[]) => { for (const x of xs) if (x.t === "gap") out.push({ field: x.field, label: x.label }); };
  for (const b of blocks) {
    if (b.t === "p") scan(b.inline);
    if (b.t === "ul") b.items.forEach((i) => scan(i.inline));
    if (b.t === "table") b.rows.forEach((r) => r.forEach(scan));
  }
  return out;
};

/** « Établi par » : la structure et la personne qui réalisent le document (jamais FormaSwift par défaut). Absent de la fiche : encadré « À compléter ». */
export function establishedBy(org: Organization): Inline[] {
  const part = (v: string | undefined, field: string, label: string): Inline[] => (has(v) ? [T(v.trim())] : [gap(field, label)]);
  return [T("Établi par : ", true), ...part(org.name, "org.name", "nom de la structure (fiche de l'organisme)"), T(", "), ...part(org.author, "org.author", "nom de la personne (fiche de l'organisme)")];
}
/** Texte court pour les en-têtes et la page de garde ; vide tant que la fiche ne le permet pas. */
export const establishedByText = (org: Organization): string => [org.name, org.author].filter(has).map((v) => v.trim()).join(", ");

export function programmeBlocks(data: ProjectData, org: Organization, kind: DocKind): Block[] {
  const o = data.project.offer ?? {};
  const f = scenarioFacts(data);
  const B: Block[] = [];
  const dur = f.durationKnown ? computeDuration(data) : null;
  const durText = dur ? (dur.totalMin !== null ? hm(dur.totalMin) : `de ${hm(dur.minMin)} à ${hm(dur.maxMin)}`) : null;
  const mod = f.modalityKnown ? computeModality(data) : null;
  const modText = mod ? [mod.psa.P > 0 && "présentiel", mod.psa.S > 0 && "à distance synchrone", mod.psa.A > 0 && "à distance asynchrone"].filter(Boolean).join(", ") : null;
  const objectives = data.entities.objectives;
  const seqs = data.entities.sequences.map((s) => ({ s, acts: data.entities.activities.filter((a) => a.sequenceId === s.id) }));
  const outline = flatten(buildView(data).roots);
  const byFormat = new Map<string, number>();
  for (const a of data.entities.activities) if (a.format) byFormat.set(a.format, (byFormat.get(a.format) ?? 0) + (a.durationMin ?? 0));
  const methods = [...byFormat.entries()].map(([k, m]) => `${ACTIVITY_FORMAT_PLURALS[k as keyof typeof ACTIVITY_FORMAT_PLURALS]}${m > 0 ? ` (${m} min)` : ""}`).join(", ");
  const evalRows = data.entities.assessments.map((a) => ({
    acts: a.activityIds.map((id) => data.entities.activities.find((x) => x.id === id)?.title).filter(Boolean) as string[],
    crit: data.entities.criteria.filter((c) => c.assessmentId === a.id).map((c) => c.label),
    methods: a.methods ?? [],
  })).filter((r) => r.crit.length > 0 || r.methods.length > 0);
  const c = o.certification ?? {};
  const certNeeded = o.recognition === "rncp" || o.recognition === "rs";
  const syl = kind === "syllabus";

  B.push({ t: "kicker", text: syl ? "Syllabus, document pédagogique" : "Programme de formation, information du public" });
  B.push({ t: "title", text: data.project.title });
  B.push({ t: "p", inline: establishedBy(org) });

  B.push({ t: "h", text: "Public et prérequis" });
  if (has(data.project.audience)) B.push({ t: "p", inline: [T(data.project.audience)] });
  B.push({ t: "p", inline: o.noPrerequisites === true ? [T("Aucun prérequis.")] : txt(o.prerequisites, "offer.prerequisites", "prérequis ou « aucun prérequis »") });

  B.push({ t: "h", text: syl ? "Objectifs et niveau visé" : "Objectifs" });
  if (objectives.length === 0) B.push({ t: "p", inline: [gap("objectives", "objectifs (espace Objectifs)")] });
  else {
    B.push({ t: "p", muted: true, inline: [T("À l'issue de la formation, l'apprenant sera capable de :")] });
    if (syl) {
      // syllabus : chaque objectif avec ses conditions, son critère de réussite et son niveau (G2-25) ; « à préciser » tant que ce n'est pas écrit
      B.push({ t: "table", headers: ["Objectif", "Conditions", "Critère de réussite", "Niveau"], rows: objectives.map((ob) => {
        const lv = objectiveLevel(ob);
        return [[T(ob.label)], [T(ob.conditions ?? "à préciser")], [T(ob.successCriterion ?? "à préciser")], [T(lv ? `Marche ${lv.level} · ${lv.name}` : "à préciser")]];
      }) });
    } else B.push({ t: "ul", items: objectives.map((ob) => ({ depth: 0, inline: [T(ob.label)] })) });
  }

  B.push({ t: "h", text: syl ? "Plan développé" : "Contenu" });
  if (seqs.length > 0) {
    if (syl) {
      B.push({ t: "table", headers: ["Séquence", "Activité", "Format", "Durée"], rows: seqs.flatMap(({ s, acts }) => acts.map((a, i) => [
        [T(i === 0 ? s.title : "")], [T(a.title)], [T(a.format ? ACTIVITY_FORMAT_LABELS[a.format] : "à préciser")], [T(a.durationMin === null ? "à préciser" : `${a.durationMin} min`)],
      ])) });
    } else {
      B.push({ t: "ul", items: seqs.map(({ s, acts }) => ({ depth: 0, inline: [T(s.title, true), ...(acts.length ? [T(` : ${acts.map((a) => a.title + (a.durationMin === null ? "" : ` (${a.durationMin} min)`)).join(" ; ")}`)] : [])] })) });
    }
  } else if (outline.length > 1) B.push({ t: "ul", items: outline.map((n) => ({ depth: n.depth, inline: [T(n.label)] })) });
  else B.push({ t: "p", inline: [gap("content", "contenu : carte des compétences ou déroulé")] });

  if (syl && objectives.length > 0 && data.entities.activities.length > 0) {
    B.push({ t: "h", text: "Alignement objectifs, activités, évaluations" });
    B.push({ t: "table", headers: ["Objectif", "Activités", "Évaluation et critères"], rows: objectives.map((ob) => {
      const acts = data.entities.activities.filter((a) => a.objectiveIds.includes(ob.id)).map((a) => a.title);
      const links = data.relations.assessmentLinks.filter((l) => l.objectiveId === ob.id);
      const ev = links.map((l) => data.entities.criteria.filter((cr) => l.criterionIds.includes(cr.id)).map((cr) => cr.label).join(" ; ")).filter(Boolean);
      return [[T(ob.label)], [T(acts.join(" ; ") || "à préciser")], [T(ev.join(" | ") || "à préciser")]];
    }) });
  }

  B.push({ t: "h", text: "Durée, horaires, effectifs" });
  B.push({ t: "p", inline: [T("Durée : "), ...(durText ? [T(durText)] : txt(o.durationText, "offer.durationText", "durée")), T(". Horaires : "), ...txt(o.schedule, "offer.schedule", "horaires"), T(". Effectif : "), ...txt(o.groupSize, "offer.groupSize", "effectifs"), T(".")] });

  B.push({ t: "h", text: syl ? "Méthodes pédagogiques et modalités" : "Modalités et méthodes pédagogiques" });
  B.push({ t: "p", inline: [T("Modalités : "), ...(modText ? [T(modText)] : txt(o.modalitiesText, "offer.modalitiesText", "modalités pédagogiques (lieu, synchrone ou asynchrone)")), T(".")] });
  B.push({ t: "p", inline: [T("Méthodes : "), ...(f.formatsAll ? [T(methods)] : txt(o.methodsText, "offer.methodsText", "méthodes mobilisées (format de chaque activité)")), T(".")] });
  if (data.entities.resources.length > 0) B.push({ t: "p", inline: [T(`Ressources : ${data.entities.resources.map((r) => r.title).join(", ")}.`)] });

  B.push({ t: "h", text: "Modalités d'évaluation" });
  if (evalRows.length > 0) B.push({ t: "ul", items: evalRows.map((r) => ({ depth: 0, inline: [T(`${r.acts.length ? `${r.acts.join(", ")} : ` : ""}${[r.methods.join(", "), r.crit.length ? `${r.methods.length ? "critères : " : ""}${r.crit.join(" ; ")}` : ""].filter(Boolean).join(" ; ")}`)] })) });
  else B.push({ t: "p", inline: txt(o.evaluationText, "offer.evaluationText", "modalités d'évaluation") });
  B.push({ t: "p", inline: [T("Sanction éventuelle : "), ...txt(o.sanction, "offer.sanction", "sanction éventuelle de la formation")] });

  if (!syl) {
    B.push({ t: "h", text: "Reconnaissance délivrée" });
    if (!o.recognition) B.push({ t: "p", inline: [gap("offer.recognition", "type de reconnaissance")] });
    else if (!certNeeded) B.push({ t: "p", inline: [T(RECOG_TEXT[o.recognition as "none" | "attestation"])] });
    else {
      const k = (v: string | undefined) => (has(v) ? v : "…");
      B.push({ t: "p", inline: [T(k(c.label), true), T(` : code ${k(c.code)}, certificateur ${k(c.certifier)}, niveau ${k(c.level)}, enregistrée le ${k(c.registeredOn)}. Poursuites d'études : ${k(c.nextSteps)}.`)] });
      if (["label", "code", "certifier", "level", "registeredOn", "nextSteps"].some((x) => !has((c as Record<string, string | undefined>)[x]))) B.push({ t: "p", inline: [gap("offer.certification", "libellé, code, certificateur, niveau, date, poursuites d'études")] });
    }
    B.push({ t: "h", text: "Financement, tarif, délais d'accès" });
    B.push({ t: "p", inline: [T("Financement : "), ...txt(o.financing, "offer.financing", "modalités de financement")] });
    B.push({ t: "p", inline: [T("Tarif : "), ...txt(o.price, "offer.price", "tarif")] });
    B.push({ t: "p", inline: [T("Délais d'accès : "), ...txt(o.accessDelay, "offer.accessDelay", "délais d'accès")] });
    B.push({ t: "h", text: "Contacts et accessibilité" });
    B.push({ t: "p", inline: txt(org.contact, "org.contact", "contact (fiche de l'organisme)") });
    B.push({ t: "p", inline: txt(org.handicap, "org.handicap", "accessibilité aux personnes en situation de handicap (fiche de l'organisme)") });
    B.push({ t: "h", text: "Intervenants" });
    B.push({ t: "p", inline: txt(o.trainers, "offer.trainers", "formateurs, diplômes, titres ou références") });
    B.push({ t: "h", text: "Règlement intérieur" });
    B.push({ t: "p", inline: txt(org.rules, "org.rules", "règlement intérieur (fiche de l'organisme)") });
    B.push({ t: "h", text: "Résultats" });
    B.push({ t: "p", inline: txt(o.results, "offer.results", "indicateurs de résultats et méthode de calcul") });
  } else {
    B.push({ t: "h", text: "Référents" });
    B.push({ t: "p", inline: [T("Pédagogique : "), ...txt(o.refPedagogical, "offer.refPedagogical", "référent pédagogique"), T(" · Administratif : "), ...txt(o.refAdministrative, "offer.refAdministrative", "référent administratif")] });
  }
  B.push({ t: "p", muted: true, inline: [T("Mis à jour le : "), ...(has(o.updatedOn) ? [T(new Date(o.updatedOn).toLocaleDateString("fr-FR"))] : [gap("offer.updatedOn", "date de mise à jour")])] });
  B.push({ t: "foot", text: COPYRIGHT });
  return B;
}
