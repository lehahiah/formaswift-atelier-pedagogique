import type { ProjectData } from "./schema.ts";
import { computeCoverage, computeDuration, computeResources } from "./compute.ts";
import { validateProject } from "./validate.ts";
import type { Issue } from "./issues.ts";

export type Audience = "concepteur" | "apprenant";

export interface DerouleRow {
  repere: string;
  startMin: number | null;
  durationMin: number | null;
  sequenceTitle: string;
  activityId: string;
  activityTitle: string;
  objectives: string[];
  resources: string[];
  assessments: string[];
}

/**
 * Instantané unique d'un projet : TOUS les exports (JSON, DOCX, PDF, SVG) en dérivent (K09).
 * Aucune donnée ressaisie ; les champs absents sont explicités, jamais inventés.
 */
export interface Snapshot {
  audience: Audience;
  generatedAt: string;
  schemaVersion: string;
  status: "complet" | "brouillon";
  project: { title: string; need?: string; audience?: string; durationTargetMin: number | null };
  /** Absent de l'export apprenant (R15, T12). */
  internalNote?: string;
  /** Alertes de conception : absentes de l'export apprenant par défaut. */
  warnings: Issue[];
  totals: { durationMin: number; durationComplete: boolean; objectives: number; distinctResources: number; activities: number; sequences: number; coverageActivities: string; coverageAssessments: string };
  competencies: { id: string; label: string; depth: number }[];
  objectives: { id: string; label: string; competencies: string[]; activities: string[]; assessments: string[] }[];
  progression: { sequenceId: string; title: string; objectives: string[]; durationMin: number; durationComplete: boolean; activities: string[] }[];
  deroule: DerouleRow[];
  resources: { id: string; title: string; usedIn: string[] }[];
  assessments: { id: string; where: string; objectives: string[]; criteria: string[] }[];
}

export function formatMinutes(min: number | null): string {
  if (min === null) return "Non renseigné";
  const h = Math.floor(min / 60), m = min % 60;
  const NB = "\u00a0"; // espace insécable : une durée ne se coupe jamais en fin de ligne
  return h ? `${h}${NB}h${NB}${String(m).padStart(2, "0")}` : `${m}${NB}min`;
}

const pct = (n: number, d: number) => (d === 0 ? "N/A" : `${n}/${d}`);

export function buildSnapshot(
  d: ProjectData,
  opts: { audience?: Audience; generatedAt: string; competencyTree: { id: string; label: string; depth: number }[] },
): Snapshot {
  const audience = opts.audience ?? "concepteur";
  const dur = computeDuration(d), cov = computeCoverage(d), res = computeResources(d);
  const validation = validateProject(d);
  const label = new Map(d.entities.objectives.map((o) => [o.id, o.label]));
  const act = new Map(d.entities.activities.map((a) => [a.id, a]));
  const nodeLabel = new Map(d.entities.nodes.map((n) => [n.id, n.label]));
  const resTitle = new Map(d.entities.resources.map((r) => [r.id, r.title]));
  const critOf = (aid: string) => d.entities.criteria.filter((c) => c.assessmentId === aid).map((c) => c.label);

  // Déroulé : ordre des séquences puis des activités (l'ordre des tableaux fait foi).
  const rows: DerouleRow[] = [];
  let cursor: number | null = 0;
  for (const s of d.entities.sequences) {
    for (const a of d.entities.activities.filter((x) => x.sequenceId === s.id)) {
      const start: number | null = cursor;
      rows.push({
        repere: start === null ? "Non renseigné" : a.durationMin === null ? `À partir de ${formatMinutes(start)} (durée inconnue)` : `${formatMinutes(start)} à ${formatMinutes(start + a.durationMin)}`,
        startMin: start,
        durationMin: a.durationMin,
        sequenceTitle: s.title,
        activityId: a.id,
        activityTitle: a.title,
        objectives: a.objectiveIds.map((o) => label.get(o) ?? o),
        resources: a.resourceIds.map((r) => resTitle.get(r) ?? r),
        assessments: d.entities.assessments.filter((e) => e.activityId === a.id).flatMap((e) => critOf(e.id)),
      });
      cursor = cursor === null || a.durationMin === null ? null : cursor + a.durationMin;
    }
  }

  return {
    audience,
    generatedAt: opts.generatedAt,
    schemaVersion: "atelier-0.1",
    status: validation.warnings.length === 0 ? "complet" : "brouillon",
    project: { title: d.project.title, need: d.project.need, audience: d.project.audience, durationTargetMin: d.project.durationTargetMin ?? null },
    ...(audience === "concepteur" && d.project.internalNote ? { internalNote: d.project.internalNote } : {}),
    warnings: audience === "concepteur" ? validation.warnings : [],
    totals: {
      durationMin: dur.totalMin,
      durationComplete: dur.complete,
      objectives: d.entities.objectives.length,
      distinctResources: res.distinctUsed,
      activities: d.entities.activities.length,
      sequences: d.entities.sequences.length,
      coverageActivities: pct(cov.activities.numerator, cov.activities.denominator),
      coverageAssessments: pct(cov.assessments.numerator, cov.assessments.denominator),
    },
    competencies: opts.competencyTree,
    objectives: d.entities.objectives.map((o) => ({
      id: o.id,
      label: o.label,
      competencies: o.nodeIds.map((n) => nodeLabel.get(n) ?? n),
      activities: cov.byObjective[o.id]!.activityIds.map((a) => act.get(a)!.title),
      assessments: cov.byObjective[o.id]!.assessmentIds,
    })),
    progression: d.entities.sequences.map((s) => {
      const objs = new Set<string>();
      s.grainIds.forEach((g) => d.entities.grains.find((x) => x.id === g)?.objectiveIds.forEach((o) => objs.add(o)));
      return {
        sequenceId: s.id,
        title: s.title,
        objectives: [...objs].map((o) => label.get(o) ?? o),
        durationMin: dur.bySequence[s.id]?.totalMin ?? 0,
        durationComplete: dur.bySequence[s.id]?.complete ?? true,
        activities: d.entities.activities.filter((a) => a.sequenceId === s.id).map((a) => a.title),
      };
    }),
    deroule: rows,
    resources: res.usages.map((u) => ({ id: u.resourceId, title: u.title, usedIn: u.activityIds.map((a) => act.get(a)!.title) })),
    assessments: d.entities.assessments.map((e) => ({
      id: e.id,
      where: e.activityId ? act.get(e.activityId)?.title ?? e.activityId : "Évaluation autonome",
      objectives: e.objectiveIds.map((o) => label.get(o) ?? o),
      criteria: critOf(e.id),
    })),
  };
}

export interface CoverText { kicker: string; title: string; subtitle: string; meta: string[]; alt: string }

const COPYRIGHT_TEXT = "© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.";

/** Textes de la page de garde, dérivés de l'instantané (rien n'est ressaisi). Le copyright figure déjà sur le fond officiel. */
export function coverText(s: Snapshot): CoverText {
  const date = new Date(s.generatedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const brouillon = s.status === "brouillon" || !s.totals.durationComplete;
  return {
    kicker: "ATELIER DE CONCEPTION PÉDAGOGIQUE",
    title: s.project.title,
    subtitle: "Dossier de conception pédagogique",
    meta: [
      `${s.audience === "apprenant" ? "VERSION APPRENANT" : "VERSION CONCEPTEUR"}  |  ${date.toUpperCase()}${brouillon ? "  |  BROUILLON" : ""}`,
      ...(s.project.audience ? [`Public : ${s.project.audience}`] : []),
      `Durée prévue : ${formatMinutes(s.totals.durationMin)}${s.totals.durationComplete ? "" : " (total partiel)"}`,
    ],
    alt: `Page de garde FormaSwift : ${s.project.title}. ${COPYRIGHT_TEXT}`,
  };
}

/**
 * Liste bornée pour une cellule de tableau (anomalie A-09) : au plus `max` éléments, puis un renvoi explicite.
 * Aucune information n'est perdue : la liste complète figure dans le déroulé.
 */
export function compactList(items: string[], max = 5, noun = "autre(s) activité(s)"): string[] {
  return items.length <= max ? items : [...items.slice(0, max), `+ ${items.length - max} ${noun}, voir le déroulé`];
}
