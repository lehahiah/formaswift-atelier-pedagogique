import { ProjectDataSchema, type ProjectData } from "./schema.ts";
import { err, warn, type Issue } from "./issues.ts";

/** Unicité des identifiants par collection, puis collisions entre collections (K11). */
function checkUniqueIds(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  const collections: Record<string, { id: string }[]> = {
    nodes: d.entities.nodes, objectives: d.entities.objectives, grains: d.entities.grains,
    sequences: d.entities.sequences, resources: d.entities.resources, activities: d.entities.activities,
    assessments: d.entities.assessments, criteria: d.entities.criteria,
  };
  const seenGlobal = new Map<string, string>();
  for (const [name, items] of Object.entries(collections)) {
    const seen = new Set<string>();
    for (const it of items) {
      if (seen.has(it.id)) issues.push(err("ID_DOUBLON", `Identifiant en double « ${it.id} » dans ${name}.`, `entities.${name}`));
      seen.add(it.id);
      const other = seenGlobal.get(it.id);
      if (other && other !== name) {
        issues.push(warn("ID_COLLISION_INTER_COLLECTIONS", `L'identifiant « ${it.id} » existe dans ${other} et ${name}.`, `entities.${name}`));
      }
      seenGlobal.set(it.id, name);
    }
  }
  return issues;
}

/** Intégrité référentielle : aucune référence orpheline (T08). */
function checkReferences(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
  const nodes = ids(d.entities.nodes), objs = ids(d.entities.objectives), grains = ids(d.entities.grains);
  const seqs = ids(d.entities.sequences), res = ids(d.entities.resources), acts = ids(d.entities.activities);
  const asm = ids(d.entities.assessments);
  const ref = (set: Set<string>, value: string, label: string, path: string) => {
    if (!set.has(value)) issues.push(err("REFERENCE_ORPHELINE", `${label} « ${value} » introuvable.`, path));
  };
  d.relations.nodeRelations.forEach((r, i) => {
    ref(nodes, r.sourceId, "Nœud source", `relations.nodeRelations[${i}].sourceId`);
    ref(nodes, r.targetId, "Nœud cible", `relations.nodeRelations[${i}].targetId`);
  });
  d.entities.objectives.forEach((o, i) => o.nodeIds.forEach((n) => ref(nodes, n, "Nœud", `entities.objectives[${i}].nodeIds`)));
  d.entities.grains.forEach((g, i) => g.objectiveIds.forEach((o) => ref(objs, o, "Objectif", `entities.grains[${i}].objectiveIds`)));
  d.entities.sequences.forEach((s, i) => s.grainIds.forEach((g) => ref(grains, g, "Grain", `entities.sequences[${i}].grainIds`)));
  d.entities.activities.forEach((a, i) => {
    ref(seqs, a.sequenceId, "Séquence", `entities.activities[${i}].sequenceId`);
    a.objectiveIds.forEach((o) => ref(objs, o, "Objectif", `entities.activities[${i}].objectiveIds`));
    a.resourceIds.forEach((r) => ref(res, r, "Ressource", `entities.activities[${i}].resourceIds`));
  });
  d.entities.assessments.forEach((e, i) => {
    if (e.activityId !== null) ref(acts, e.activityId, "Activité", `entities.assessments[${i}].activityId`);
    e.objectiveIds.forEach((o) => ref(objs, o, "Objectif", `entities.assessments[${i}].objectiveIds`));
  });
  d.entities.criteria.forEach((k, i) => ref(asm, k.assessmentId, "Évaluation", `entities.criteria[${i}].assessmentId`));
  return issues;
}

/** Détecte un cycle dans un graphe orienté ; renvoie un chemin de nœuds ou null. */
export function findCycle(edges: [string, string][]): string[] | null {
  const adj = new Map<string, string[]>();
  for (const [a, b] of edges) (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const visit = (n: string): string[] | null => {
    state.set(n, 1);
    stack.push(n);
    for (const m of adj.get(n) ?? []) {
      if (state.get(m) === 1) return [...stack.slice(stack.indexOf(m)), m];
      if (!state.has(m)) {
        const c = visit(m);
        if (c) return c;
      }
    }
    stack.pop();
    state.set(n, 2);
    return null;
  };
  for (const n of adj.keys()) if (!state.has(n)) {
    const c = visit(n);
    if (c) return c;
  }
  return null;
}

/** Pas de cycle dans les relations hiérarchiques ni de dépendance. */
function checkGraphs(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  for (const type of ["decompose", "requires"] as const) {
    const rels = d.relations.nodeRelations.filter((r) => r.type === type);
    for (const r of rels) if (r.sourceId === r.targetId) issues.push(err("AUTO_BOUCLE", `Le nœud « ${r.sourceId} » est relié à lui-même (${type}).`));
    const cycle = findCycle(rels.filter((r) => r.sourceId !== r.targetId).map((r) => [r.sourceId, r.targetId]));
    if (cycle) issues.push(err("CYCLE", `Cycle dans les relations « ${type} » : ${cycle.join(" → ")}.`));
  }
  return issues;
}

/** Contrôles de conception (conseils, non bloquants) : C01, C02, C03, R05. */
function checkDesign(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  for (const o of d.entities.objectives) {
    if (!d.entities.activities.some((a) => a.objectiveIds.includes(o.id)))
      issues.push(warn("C01_OBJECTIF_SANS_ACTIVITE", `L'objectif « ${o.label} » n'est lié à aucune activité.`, `objectives.${o.id}`));
    if (!d.entities.assessments.some((e) => e.objectiveIds.includes(o.id)))
      issues.push(warn("C02_OBJECTIF_SANS_EVALUATION", `L'objectif « ${o.label} » n'a aucune évaluation prévue.`, `objectives.${o.id}`));
  }
  for (const e of d.entities.assessments)
    if (!d.entities.criteria.some((k) => k.assessmentId === e.id))
      issues.push(warn("C03_EVALUATION_SANS_CRITERE", `L'évaluation « ${e.id} » n'a aucun critère.`, `assessments.${e.id}`));
  for (const a of d.entities.activities) {
    if (a.durationMin === null) issues.push(warn("DUREE_INCONNUE", `Durée inconnue pour l'activité « ${a.title} » : total partiel.`, `activities.${a.id}`));
    else if (a.durationMin === 0) issues.push(warn("DUREE_NULLE", `Durée à 0 minute pour l'activité « ${a.title} ».`, `activities.${a.id}`));
  }
  return issues;
}

export interface ValidationResult {
  ok: boolean;
  data?: ProjectData;
  errors: Issue[];
  warnings: Issue[];
}

/** Validation complète : structure (Zod), identifiants, références, graphes, puis conseils. */
export function validateProject(input: unknown): ValidationResult {
  const parsed = ProjectDataSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => err("STRUCTURE_INVALIDE", i.message, i.path.join("."))),
      warnings: [],
    };
  }
  const d = parsed.data;
  const all = [...checkUniqueIds(d), ...checkReferences(d), ...checkGraphs(d), ...checkDesign(d)];
  const errors = all.filter((i) => i.severity === "error");
  return { ok: errors.length === 0, data: errors.length === 0 ? d : undefined, errors, warnings: all.filter((i) => i.severity === "warning") };
}
