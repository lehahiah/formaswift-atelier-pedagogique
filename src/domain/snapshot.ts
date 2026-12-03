import type { ProjectData } from "./schema.ts";
import { assessmentObjectiveIds, computeCoverage, computeDuration, computeResources, defaultVariantId, variantActivities, variantAssessments, variantSequences } from "./compute.ts";
import { SCHEMA_VERSION } from "./version.ts";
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
  /** Variante exportée : un instantané décrit une seule variante, sans mélange (T09). */
  variant: { id: string; name: string };
  project: { title: string; need?: string; audience?: string; durationTargetMin: number | null };
  /** Absent de l'export apprenant (R15, T12). */
  internalNote?: string;
  /** Alertes de conception : absentes de l'export apprenant par défaut. */
  warnings: Issue[];
  totals: {
    /** Durée du parcours le plus long (égale à la durée du parcours unique s'il n'y a pas d'alternative). */
    durationMin: number;
    durationMinMin: number;
    /** Texte prêt à afficher : « 2 h 00 » ou « 1 h 20 à 1 h 40 selon le parcours ». Le suffixe « partiel » est ajouté par l'affichage. */
    durationLabel: string;
    hasAlternatives: boolean;
    durationComplete: boolean;
    objectives: number; distinctResources: number; activities: number; sequences: number;
    coverageActivities: string; coverageAssessments: string;
  };
  competencies: { id: string; label: string; depth: number }[];
  objectives: { id: string; label: string; competencies: string[]; activities: string[]; assessments: string[] }[];
  progression: { sequenceId: string; title: string; objectives: string[]; durationMin: number; durationComplete: boolean; /** « Selon le parcours » quand la variante a des alternatives : une somme brute n'est alors la durée d'aucun parcours. */ durationText: string; activities: string[] }[];
  /** Parcours distincts (uniquement quand la variante a des alternatives) : les durées ne s'additionnent pas. */
  paths: { activities: string[]; durationMin: number; complete: boolean }[];
  deroule: DerouleRow[];
  resources: { id: string; title: string; usedIn: string[] }[];
  assessments: { id: string; where: string; objectives: string[]; criteria: string[]; methods: string[] }[];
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
  opts: { audience?: Audience; generatedAt: string; competencyTree: { id: string; label: string; depth: number }[]; variantId?: string },
): Snapshot {
  const audience = opts.audience ?? "concepteur";
  const vid = opts.variantId ?? defaultVariantId(d);
  const variant = d.entities.variants.find((v) => v.id === vid)!;
  const dur = computeDuration(d, vid), cov = computeCoverage(d, vid), res = computeResources(d, vid);
  const validation = validateProject(d);
  const label = new Map(d.entities.objectives.map((o) => [o.id, o.label]));
  const acts = variantActivities(d, vid);
  const act = new Map(acts.map((a) => [a.id, a]));
  const nodeLabel = new Map(d.entities.nodes.map((n) => [n.id, n.label]));
  const resTitle = new Map(d.entities.resources.map((r) => [r.id, r.title]));
  const critOf = (aid: string) => d.entities.criteria.filter((c) => c.assessmentId === aid).map((c) => c.label);
  const asms = variantAssessments(d, vid);
  const many = d.entities.variants.length > 1;
  // les alertes de conception d'une autre variante ne polluent pas cet instantané
  const warnings = audience === "concepteur" ? validation.warnings.filter((w) => !many || w.message.includes(`[variante ${variant.name}]`) || !w.message.includes("[variante ")) : [];

  // Déroulé : ordre des séquences puis des activités. Les repères cumulés n'ont de sens que sans alternative.
  const rows: DerouleRow[] = [];
  let cursor: number | null = 0;
  for (const a of acts) {
    const start: number | null = dur.hasAlternatives ? null : cursor;
    rows.push({
      repere: dur.hasAlternatives ? "Selon le parcours" : start === null ? "Non renseigné" : a.durationMin === null ? `À partir de ${formatMinutes(start)} (durée inconnue)` : `${formatMinutes(start)} à ${formatMinutes(start + a.durationMin)}`,
      startMin: start,
      durationMin: a.durationMin,
      sequenceTitle: d.entities.sequences.find((s) => s.id === a.sequenceId)!.title,
      activityId: a.id,
      activityTitle: a.title,
      objectives: a.objectiveIds.map((o) => label.get(o) ?? o),
      resources: a.resourceIds.map((r) => resTitle.get(r) ?? r),
      assessments: asms.filter((e) => e.activityIds.includes(a.id)).flatMap((e) => critOf(e.id)),
    });
    cursor = cursor === null || a.durationMin === null ? null : cursor + a.durationMin;
  }
  const range = dur.hasAlternatives ? `${formatMinutes(dur.minMin)} à ${formatMinutes(dur.maxMin)} selon le parcours` : formatMinutes(dur.maxMin);

  return {
    audience,
    generatedAt: opts.generatedAt,
    schemaVersion: SCHEMA_VERSION,
    status: warnings.length === 0 ? "complet" : "brouillon",
    variant: { id: variant.id, name: variant.name },
    project: { title: d.project.title, need: d.project.need, audience: d.project.audience, durationTargetMin: d.project.durationTargetMin ?? null },
    ...(audience === "concepteur" && d.project.internalNote ? { internalNote: d.project.internalNote } : {}),
    warnings,
    totals: {
      durationMin: dur.maxMin, durationMinMin: dur.minMin, durationLabel: range, hasAlternatives: dur.hasAlternatives, durationComplete: dur.complete,
      objectives: d.entities.objectives.length, distinctResources: res.distinctUsed, activities: acts.length, sequences: variantSequences(d, vid).length,
      coverageActivities: pct(cov.activities.numerator, cov.activities.denominator),
      coverageAssessments: pct(cov.assessments.numerator, cov.assessments.denominator),
    },
    competencies: opts.competencyTree,
    objectives: d.entities.objectives.map((o) => ({
      id: o.id, label: o.label,
      competencies: o.nodeIds.map((n) => nodeLabel.get(n) ?? n),
      activities: cov.byObjective[o.id]!.activityIds.map((a) => act.get(a)!.title),
      assessments: cov.byObjective[o.id]!.assessmentIds,
    })),
    progression: variantSequences(d, vid).map((sq) => {
      const objs = new Set<string>();
      sq.grainIds.forEach((g) => d.entities.grains.find((x) => x.id === g)?.objectiveIds.forEach((o) => objs.add(o)));
      return {
        sequenceId: sq.id, title: sq.title, objectives: [...objs].map((o) => label.get(o) ?? o),
        durationMin: dur.bySequence[sq.id]?.totalMin ?? 0, durationComplete: dur.bySequence[sq.id]?.complete ?? true,
        durationText: dur.hasAlternatives ? "Selon le parcours" : `${formatMinutes(dur.bySequence[sq.id]?.totalMin ?? 0)}${dur.bySequence[sq.id]?.complete ?? true ? "" : " (partiel)"}`,
        activities: acts.filter((a) => a.sequenceId === sq.id).map((a) => a.title),
      };
    }),
    paths: dur.hasAlternatives ? dur.paths.map((p) => ({ activities: p.activityIds.map((id) => act.get(id)?.title ?? id), durationMin: p.durationMin, complete: p.complete })) : [],
    deroule: rows,
    resources: res.usages.map((u) => ({ id: u.resourceId, title: u.title, usedIn: u.activityIds.map((a) => act.get(a)!.title) })),
    assessments: asms.map((e) => ({
      id: e.id,
      where: e.activityIds.length ? e.activityIds.map((a) => act.get(a)?.title ?? a).join(", ") : "Évaluation autonome",
      objectives: assessmentObjectiveIds(d, e.id).map((o) => label.get(o) ?? o),
      criteria: critOf(e.id),
      methods: e.methods ?? [],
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
      `Durée prévue : ${s.totals.durationLabel}${s.totals.durationComplete ? "" : " (total partiel)"}`,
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
