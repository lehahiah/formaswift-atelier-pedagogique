import { METHODS_BY_LEVEL, methodGap } from "./assessmentMethods.ts";
import { ProjectDataSchema, type ProjectData } from "./schema.ts";
import { err, warn, type Issue } from "./issues.ts";
import { computeDuration, computePaths, variantActivities, variantAssessments, variantSequences } from "./compute.ts";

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
      if (!state.has(m)) { const c = visit(m); if (c) return c; }
    }
    stack.pop();
    state.set(n, 2);
    return null;
  };
  for (const n of adj.keys()) if (!state.has(n)) { const c = visit(n); if (c) return c; }
  return null;
}

type Col = { id: string }[];

function collections(d: ProjectData): Record<string, Col> {
  const e = d.entities;
  return {
    nodes: e.nodes, objectives: e.objectives, grains: e.grains, resources: e.resources, variants: e.variants, modules: e.modules,
    sequences: e.sequences, activities: e.activities, assessments: e.assessments, criteria: e.criteria, scales: e.scales,
    sessions: e.sessions, interventions: e.interventions, supportActions: e.supportActions, adaptations: e.adaptations,
    pathEdges: d.relations.pathEdges,
  };
}

/** Unicité des identifiants par collection, puis collisions entre collections (K11). */
function checkUniqueIds(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  const seenGlobal = new Map<string, string>();
  for (const [name, items] of Object.entries(collections(d))) {
    const seen = new Set<string>();
    for (const it of items) {
      if (seen.has(it.id)) issues.push(err("ID_DOUBLON", `Identifiant en double « ${it.id} » dans ${name}.`, `entities.${name}`));
      seen.add(it.id);
      const other = seenGlobal.get(it.id);
      if (other && other !== name) issues.push(warn("ID_COLLISION_INTER_COLLECTIONS", `L'identifiant « ${it.id} » existe dans ${other} et ${name}.`, `entities.${name}`));
      seenGlobal.set(it.id, name);
    }
  }
  // un seul plan FOAD et un seul plan AFEST par variante
  for (const [name, plans] of [["distancePlans", d.entities.distancePlans], ["afestPlans", d.entities.afestPlans]] as const) {
    const seen = new Set<string>();
    for (const p of plans) {
      if (seen.has(p.variantId)) issues.push(err("PLAN_EN_DOUBLE", `Plusieurs ${name} pour la variante « ${p.variantId} ».`, `entities.${name}`));
      seen.add(p.variantId);
    }
  }
  return issues;
}

/** Intégrité référentielle, y compris l'appartenance à la même variante (aucun lien entre variantes, T09). */
function checkReferences(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  const e = d.entities;
  const ids = (xs: Col) => new Set(xs.map((x) => x.id));
  const nodes = ids(e.nodes), objs = ids(e.objectives), grains = ids(e.grains), res = ids(e.resources), vars = ids(e.variants);
  const mods = new Map(e.modules.map((m) => [m.id, m.variantId]));
  const seqs = new Map(e.sequences.map((s) => [s.id, s.variantId]));
  const acts = new Map(e.activities.map((a) => [a.id, seqs.get(a.sequenceId)]));
  const asms = new Map(e.assessments.map((a) => [a.id, a.variantId]));
  const sessions = new Map(e.sessions.map((s) => [s.id, s.variantId]));
  const scales = ids(e.scales);
  const ref = (set: Set<string>, value: string, label: string, path: string) => {
    if (!set.has(value)) issues.push(err("REFERENCE_ORPHELINE", `${label} « ${value} » introuvable.`, path));
  };
  /** Référence vers une entité qui doit appartenir à la variante donnée. */
  const inVariant = (m: Map<string, string | undefined>, value: string, variantId: string, label: string, path: string) => {
    if (!m.has(value)) { issues.push(err("REFERENCE_ORPHELINE", `${label} « ${value} » introuvable.`, path)); return; }
    if (m.get(value) !== variantId) issues.push(err("LIEN_INTER_VARIANTES", `${label} « ${value} » appartient à une autre variante que « ${variantId} ».`, path));
  };
  d.relations.nodeRelations.forEach((r, i) => {
    ref(nodes, r.sourceId, "Nœud source", `relations.nodeRelations[${i}].sourceId`);
    ref(nodes, r.targetId, "Nœud cible", `relations.nodeRelations[${i}].targetId`);
  });
  e.objectives.forEach((o, i) => o.nodeIds.forEach((n) => ref(nodes, n, "Nœud", `entities.objectives[${i}].nodeIds`)));
  e.grains.forEach((g, i) => g.objectiveIds.forEach((o) => ref(objs, o, "Objectif", `entities.grains[${i}].objectiveIds`)));
  e.modules.forEach((m, i) => ref(vars, m.variantId, "Variante", `entities.modules[${i}].variantId`));
  e.sequences.forEach((s, i) => {
    ref(vars, s.variantId, "Variante", `entities.sequences[${i}].variantId`);
    if (s.moduleId) inVariant(mods, s.moduleId, s.variantId, "Module", `entities.sequences[${i}].moduleId`);
    s.grainIds.forEach((g) => ref(grains, g, "Grain", `entities.sequences[${i}].grainIds`));
  });
  e.activities.forEach((a, i) => {
    if (!seqs.has(a.sequenceId)) issues.push(err("REFERENCE_ORPHELINE", `Séquence « ${a.sequenceId} » introuvable.`, `entities.activities[${i}].sequenceId`));
    a.objectiveIds.forEach((o) => ref(objs, o, "Objectif", `entities.activities[${i}].objectiveIds`));
    a.resourceIds.forEach((r) => ref(res, r, "Ressource", `entities.activities[${i}].resourceIds`));
  });
  e.assessments.forEach((a, i) => {
    ref(vars, a.variantId, "Variante", `entities.assessments[${i}].variantId`);
    a.activityIds.forEach((x) => inVariant(acts, x, a.variantId, "Activité", `entities.assessments[${i}].activityIds`));
  });
  e.criteria.forEach((k, i) => {
    ref(ids(e.assessments), k.assessmentId, "Évaluation", `entities.criteria[${i}].assessmentId`);
    if (k.scaleId) ref(scales, k.scaleId, "Échelle", `entities.criteria[${i}].scaleId`);
  });
  const pairs = new Set<string>();
  d.relations.assessmentLinks.forEach((l, i) => {
    const p = `relations.assessmentLinks[${i}]`;
    ref(ids(e.assessments), l.assessmentId, "Évaluation", `${p}.assessmentId`);
    ref(objs, l.objectiveId, "Objectif", `${p}.objectiveId`);
    for (const c of l.criterionIds) {
      const k = e.criteria.find((x) => x.id === c);
      if (!k) issues.push(err("REFERENCE_ORPHELINE", `Critère « ${c} » introuvable.`, `${p}.criterionIds`));
      else if (k.assessmentId !== l.assessmentId) issues.push(err("CRITERE_AUTRE_EVALUATION", `Le critère « ${c} » appartient à l'évaluation « ${k.assessmentId} », pas à « ${l.assessmentId} ».`, `${p}.criterionIds`));
    }
    const key = `${l.assessmentId}|${l.objectiveId}`;
    if (pairs.has(key)) issues.push(err("LIEN_EN_DOUBLE", `Lien en double entre l'évaluation « ${l.assessmentId} » et l'objectif « ${l.objectiveId} ».`, p));
    pairs.add(key);
  });
  d.relations.pathEdges.forEach((p, i) => {
    const path = `relations.pathEdges[${i}]`;
    ref(vars, p.variantId, "Variante", `${path}.variantId`);
    inVariant(acts, p.sourceActivityId, p.variantId, "Activité source", `${path}.sourceActivityId`);
    inVariant(acts, p.targetActivityId, p.variantId, "Activité cible", `${path}.targetActivityId`);
  });
  e.sessions.forEach((s, i) => {
    ref(vars, s.variantId, "Variante", `entities.sessions[${i}].variantId`);
    s.activityIds.forEach((x) => inVariant(acts, x, s.variantId, "Activité", `entities.sessions[${i}].activityIds`));
  });
  e.interventions.forEach((x, i) => {
    ref(vars, x.variantId, "Variante", `entities.interventions[${i}].variantId`);
    if (x.activityId) inVariant(acts, x.activityId, x.variantId, "Activité", `entities.interventions[${i}].activityId`);
    if (x.sessionId) inVariant(sessions, x.sessionId, x.variantId, "Session", `entities.interventions[${i}].sessionId`);
  });
  e.supportActions.forEach((x, i) => {
    ref(vars, x.variantId, "Variante", `entities.supportActions[${i}].variantId`);
    x.activityIds.forEach((a) => inVariant(acts, a, x.variantId, "Activité", `entities.supportActions[${i}].activityIds`));
  });
  e.adaptations.forEach((x, i) => {
    x.activityIds.forEach((a) => { if (!acts.has(a)) issues.push(err("REFERENCE_ORPHELINE", `Activité « ${a} » introuvable.`, `entities.adaptations[${i}].activityIds`)); });
    x.objectiveIds.forEach((o) => ref(objs, o, "Objectif", `entities.adaptations[${i}].objectiveIds`));
    x.resourceIds.forEach((r) => ref(res, r, "Ressource", `entities.adaptations[${i}].resourceIds`));
    x.assessmentIds.forEach((a) => { if (!asms.has(a)) issues.push(err("REFERENCE_ORPHELINE", `Évaluation « ${a} » introuvable.`, `entities.adaptations[${i}].assessmentIds`)); });
  });
  e.distancePlans.forEach((p, i) => {
    ref(vars, p.variantId, "Variante", `entities.distancePlans[${i}].variantId`);
    p.assessmentIds.forEach((a) => inVariant(asms, a, p.variantId, "Évaluation", `entities.distancePlans[${i}].assessmentIds`));
  });
  e.afestPlans.forEach((p, i) => {
    ref(vars, p.variantId, "Variante", `entities.afestPlans[${i}].variantId`);
    for (const a of [...p.situationActivityIds, ...p.reflectivePhaseActivityIds]) inVariant(acts, a, p.variantId, "Activité", `entities.afestPlans[${i}]`);
    p.assessmentIds.forEach((a) => inVariant(asms, a, p.variantId, "Évaluation", `entities.afestPlans[${i}].assessmentIds`));
  });
  return issues;
}

/** Pas de cycle dans la décomposition, la dépendance ni les parcours ; arêtes de parcours cohérentes. */
function checkGraphs(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  for (const type of ["decompose", "requires"] as const) {
    const rels = d.relations.nodeRelations.filter((r) => r.type === type);
    for (const r of rels) if (r.sourceId === r.targetId) issues.push(err("AUTO_BOUCLE", `Le nœud « ${r.sourceId} » est relié à lui-même (${type}).`));
    const cycle = findCycle(rels.filter((r) => r.sourceId !== r.targetId).map((r) => [r.sourceId, r.targetId]));
    if (cycle) issues.push(err("CYCLE", `Cycle dans les relations « ${type} » : ${cycle.join(" → ")}.`));
  }
  for (const v of d.entities.variants) {
    const edges = d.relations.pathEdges.filter((p) => p.variantId === v.id);
    for (const p of edges) if (p.sourceActivityId === p.targetActivityId) issues.push(err("PARCOURS_AUTO_BOUCLE", `L'activité « ${p.sourceActivityId} » boucle sur elle-même dans la variante « ${v.id} ».`));
    const cycle = findCycle(edges.filter((p) => p.sourceActivityId !== p.targetActivityId).map((p) => [p.sourceActivityId, p.targetActivityId]));
    if (cycle) issues.push(err("PARCOURS_CYCLE", `Cycle dans le parcours de la variante « ${v.id} » : ${cycle.join(" → ")}. Les boucles de remédiation ne sont pas gérées en V1.`));
  }
  return issues;
}

/** Contrôles de conception (conseils non bloquants), calculés PAR VARIANTE (R05, T09). */
function checkDesign(d: ProjectData): Issue[] {
  const issues: Issue[] = [];
  const many = d.entities.variants.length > 1;
  for (const o of d.entities.objectives) if (o.nodeIds.length === 0)
    issues.push(warn("OBJECTIF_SANS_COMPETENCE", `L'objectif « ${o.label} » n'est rattaché à aucune compétence de la carte.`, `objectives.${o.id}`));
  for (const v of d.entities.variants) {
    const tag = many ? ` [variante ${v.name}]` : "";
    const acts = variantActivities(d, v.id);
    const asms = variantAssessments(d, v.id);
    const asmIds = new Set(asms.map((a) => a.id));
    const links = d.relations.assessmentLinks.filter((l) => asmIds.has(l.assessmentId));
    const hasContent = variantSequences(d, v.id).length > 0 || acts.length > 0;
    if (hasContent) {
      for (const o of d.entities.objectives) {
        if (!acts.some((a) => a.objectiveIds.includes(o.id))) issues.push(warn("C01_OBJECTIF_SANS_ACTIVITE", `L'objectif « ${o.label} » n'est lié à aucune activité.${tag}`, `objectives.${o.id}`));
        if (!links.some((l) => l.objectiveId === o.id)) issues.push(warn("C02_OBJECTIF_SANS_EVALUATION", `L'objectif « ${o.label} » n'a aucune évaluation prévue.${tag}`, `objectives.${o.id}`));
      }
    }
    for (const g of d.entities.grains) if (g.objectiveIds.length === 0)
      issues.push(warn("GRAIN_SANS_OBJECTIF", `Le grain « ${g.title ?? g.id} » n'est lié à aucun objectif : à relier ou à supprimer.`, `grains.${g.id}`));
    for (const e of asms) {
      const crit = d.entities.criteria.filter((k) => k.assessmentId === e.id);
      if (crit.length === 0) issues.push(warn("C03_EVALUATION_SANS_CRITERE", `L'évaluation « ${e.id} » n'a aucun critère.${tag}`, `assessments.${e.id}`));
      const adv = methodGap(d, e.id);
      if (adv) issues.push(warn("EVALUATION_MODALITE_NIVEAU", `L'évaluation de l'objectif « ${adv.objectiveLabel} » (niveau ${adv.objectiveLevel}, ${METHODS_BY_LEVEL[adv.objectiveLevel - 1]!.name}) repose sur ${adv.methods.map((m) => `« ${m} »`).join(", ")}, plutôt adapté au niveau ${adv.methodsLevel} (${METHODS_BY_LEVEL[adv.methodsLevel - 1]!.name}). Proposition : ${adv.proposal}.${tag}`, `assessments.${e.id}`));
    }
    for (const a of acts) {
      if (a.durationMin === null) issues.push(warn("DUREE_INCONNUE", `Durée inconnue pour l'activité « ${a.title} » : total partiel.${tag}`, `activities.${a.id}`));
      else if (a.durationMin === 0) issues.push(warn("DUREE_NULLE", `Durée à 0 minute pour l'activité « ${a.title} ».${tag}`, `activities.${a.id}`));
    }
    // parcours : alternatives sans condition, activités hors parcours, durée cible
    const edges = d.relations.pathEdges.filter((p) => p.variantId === v.id);
    const bySource = new Map<string, typeof edges>();
    for (const p of edges) (bySource.get(p.sourceActivityId) ?? bySource.set(p.sourceActivityId, []).get(p.sourceActivityId)!).push(p);
    for (const [src, out] of bySource) if (out.length > 1 && out.some((p) => !p.condition?.trim()))
      issues.push(warn("OM08_ALTERNATIVE_SANS_CONDITION", `Les alternatives après l'activité « ${src} » n'ont pas toutes un critère d'accès.${tag}`, `variants.${v.id}`));
    if (edges.length) {
      const info = computePaths(d, v.id);
      for (const id of info.orphanActivityIds) issues.push(warn("PARCOURS_ACTIVITE_ISOLEE", `L'activité « ${id} » n'est reliée à aucun parcours alors que la variante en définit.${tag}`, `activities.${id}`));
      if (info.truncated) issues.push(warn("PARCOURS_TRONQUES", `Plus de 1000 parcours : l'énumération est tronquée.${tag}`, `variants.${v.id}`));
    }
    const target = d.project.durationTargetMin;
    if (target !== null && target !== undefined) {
      const dur = computeDuration(d, v.id);
      if (dur.maxMin > target) issues.push(warn("OM01_DUREE_CIBLE_DEPASSEE", `La durée prévue (${dur.maxMin} min) dépasse la durée cible (${target} min).${tag}`, `variants.${v.id}`));
    }
    // FOAD (A06, OM03) : activités à distance sans assistance technique et pédagogique identifiées
    if (acts.some((a) => a.location === "distance")) {
      const plan = d.entities.distancePlans.find((p) => p.variantId === v.id);
      if (!plan || plan.technicalAssistance !== true || plan.pedagogicalAssistance !== true)
        issues.push(warn("A06_FOAD_SANS_ASSISTANCE", `Des activités se déroulent à distance mais l'assistance technique et pédagogique n'est pas toutes deux identifiées (à vérifier selon le cadre applicable).${tag}`, `variants.${v.id}`));
    }
    // AFEST (OM04) : composantes et phase réflexive distincte de la mise en situation
    const afestActs = acts.filter((a) => a.situation === "afest");
    const afest = d.entities.afestPlans.find((p) => p.variantId === v.id);
    if (afestActs.length || afest) {
      const situations = new Set([...(afest?.situationActivityIds ?? []), ...afestActs.map((a) => a.id)]);
      const reflective = (afest?.reflectivePhaseActivityIds ?? []).filter((id) => !situations.has(id));
      if (reflective.length === 0) issues.push(warn("OM04_AFEST_SANS_PHASE_REFLEXIVE", `Situation AFEST sans phase réflexive distincte de la mise en situation.${tag}`, `variants.${v.id}`));
      if (afest?.workAnalysis !== true) issues.push(warn("OM04_AFEST_SANS_ANALYSE", `Situation AFEST sans analyse de l'activité de travail confirmée.${tag}`, `variants.${v.id}`));
      if (afest?.trainerDesignated !== true) issues.push(warn("OM04_AFEST_SANS_FORMATEUR", `Situation AFEST sans formateur désigné confirmé.${tag}`, `variants.${v.id}`));
      if (!afest || afest.assessmentIds.length === 0) issues.push(warn("OM04_AFEST_SANS_EVALUATION", `Situation AFEST sans évaluation spécifique prévue.${tag}`, `variants.${v.id}`));
    }
    for (const s of d.entities.supportActions.filter((x) => x.variantId === v.id))
      if (!s.responsible?.trim()) issues.push(warn("A10_ACCOMPAGNEMENT_SANS_RESPONSABLE", `L'action d'accompagnement « ${s.action} » n'a pas de responsable.${tag}`, `supportActions.${s.id}`));
  }
  return issues;
}

export interface ValidationResult { ok: boolean; data?: ProjectData; errors: Issue[]; warnings: Issue[] }

/** Validation complète : structure (Zod), identifiants, références et variantes, graphes, puis conseils. */
export function validateProject(input: unknown): ValidationResult {
  const parsed = ProjectDataSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => err("STRUCTURE_INVALIDE", i.message, i.path.join("."))), warnings: [] };
  }
  const d = parsed.data;
  const structural = [...checkUniqueIds(d), ...checkReferences(d), ...checkGraphs(d)];
  const errors = structural.filter((i) => i.severity === "error");
  // les conseils supposent un modèle sain : on ne les calcule qu'en l'absence d'erreur
  const all = errors.length === 0 ? [...structural, ...checkDesign(d)] : structural;
  return { ok: errors.length === 0, data: errors.length === 0 ? d : undefined, errors, warnings: all.filter((i) => i.severity === "warning") };
}
