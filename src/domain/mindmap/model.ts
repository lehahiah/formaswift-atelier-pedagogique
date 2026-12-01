/**
 * Modèle métier de la carte mentale (spike G1-02).
 * Opérations pures sur ProjectData : aucune dépendance à une bibliothèque graphique.
 * La carte est une PROJECTION du graphe nodes + relations « decompose » (jamais une seconde saisie).
 */
import { findCycle, variantActivities, variantAssessments, type ProjectData } from "../index.ts";

export interface TreeNode {
  id: string;
  label: string;
  children: TreeNode[];
  depth: number;
}

export interface MapView {
  roots: TreeNode[];
  /** Liens transversaux (requires, contributes) affichés séparément de l'arbre. */
  crossLinks: { sourceId: string; targetId: string; type: string }[];
  /** Nœuds avec plusieurs parents de décomposition : affichés sous le premier, référencés ailleurs. */
  multiParent: string[];
}

const decomposeEdges = (d: ProjectData) => d.relations.nodeRelations.filter((r) => r.type === "decompose");

/** Projection arborescente. Un nœud à plusieurs parents n'est affiché qu'une fois (sous le premier). */
export function buildView(d: ProjectData): MapView {
  const labels = new Map(d.entities.nodes.map((n) => [n.id, n.label]));
  const kids = new Map<string, string[]>();
  const parentCount = new Map<string, number>();
  for (const r of decomposeEdges(d)) {
    (kids.get(r.sourceId) ?? kids.set(r.sourceId, []).get(r.sourceId)!).push(r.targetId);
    parentCount.set(r.targetId, (parentCount.get(r.targetId) ?? 0) + 1);
  }
  const placed = new Set<string>();
  const build = (id: string, depth: number): TreeNode => {
    placed.add(id);
    const children = (kids.get(id) ?? []).filter((c) => !placed.has(c)).map((c) => build(c, depth + 1));
    return { id, label: labels.get(id) ?? id, children, depth };
  };
  const roots = d.entities.nodes.filter((n) => !parentCount.has(n.id)).map((n) => build(n.id, 0));
  return {
    roots,
    crossLinks: d.relations.nodeRelations.filter((r) => r.type !== "decompose"),
    multiParent: [...parentCount].filter(([, c]) => c > 1).map(([id]) => id),
  };
}

export function flatten(roots: TreeNode[], collapsed: ReadonlySet<string> = new Set()): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (n: TreeNode) => {
    out.push(n);
    if (!collapsed.has(n.id)) n.children.forEach(walk);
  };
  roots.forEach(walk);
  return out;
}

export const countNodes = (roots: TreeNode[]) => flatten(roots).length;

export type OpResult = { ok: true; data: ProjectData } | { ok: false; reason: string };
const clone = (d: ProjectData): ProjectData => structuredClone(d);

let counter = 0;
export function freshId(d: ProjectData, prefix = "n"): string {
  const used = new Set(d.entities.nodes.map((n) => n.id));
  let id: string;
  do id = `${prefix}${++counter}`; while (used.has(id));
  return id;
}

/** Crée un nœud racine (compétence principale) ou un enfant d'un nœud existant. */
export function addNode(d: ProjectData, parentId: string | null, label: string, id?: string): OpResult & { id?: string } {
  const text = label.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  if (parentId !== null && !d.entities.nodes.some((n) => n.id === parentId)) return { ok: false, reason: `Parent « ${parentId} » introuvable.` };
  const nid = id ?? freshId(d);
  if (d.entities.nodes.some((n) => n.id === nid)) return { ok: false, reason: `Identifiant « ${nid} » déjà utilisé.` };
  const next = clone(d);
  next.entities.nodes.push({ id: nid, label: text });
  if (parentId !== null) next.relations.nodeRelations.push({ sourceId: parentId, targetId: nid, type: "decompose" });
  return { ok: true, data: next, id: nid };
}

/**
 * Ajoute un frère JUSTE APRÈS le nœud (comme les logiciels de carte mentale). Pour une racine : une nouvelle racine juste après elle.
 */
export function addSiblingAfter(d: ProjectData, id: string, label: string, newId?: string): OpResult & { id?: string } {
  const text = label.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const at = d.entities.nodes.findIndex((n) => n.id === id);
  if (at < 0) return { ok: false, reason: `Nœud « ${id} » introuvable.` };
  const nid = newId ?? freshId(d);
  if (d.entities.nodes.some((n) => n.id === nid)) return { ok: false, reason: `Identifiant « ${nid} » déjà utilisé.` };
  const next = clone(d);
  const rels = next.relations.nodeRelations;
  const ri = rels.findIndex((r) => r.type === "decompose" && r.targetId === id);
  if (ri >= 0) {
    next.entities.nodes.push({ id: nid, label: text });
    rels.splice(ri + 1, 0, { sourceId: rels[ri]!.sourceId, targetId: nid, type: "decompose" });
  } else {
    next.entities.nodes.splice(at + 1, 0, { id: nid, label: text }); // l'ordre des racines suit celui des nœuds
  }
  return { ok: true, data: next, id: nid };
}

/**
 * Insère un NOUVEAU PARENT au-dessus d'un nœud (« ascendant ») : il prend la place du nœud parmi ses frères, et le nœud devient son enfant
 * avec toute sa descendance. Pour une racine : une nouvelle racine au-dessus. Identifiants, liens aux objectifs et ordre sont conservés.
 */
export function insertParent(d: ProjectData, id: string, label: string, newId?: string): OpResult & { id?: string } {
  const text = label.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const at = d.entities.nodes.findIndex((n) => n.id === id);
  if (at < 0) return { ok: false, reason: `Nœud « ${id} » introuvable.` };
  const nid = newId ?? freshId(d);
  if (d.entities.nodes.some((n) => n.id === nid)) return { ok: false, reason: `Identifiant « ${nid} » déjà utilisé.` };
  const next = clone(d);
  const rels = next.relations.nodeRelations;
  const ri = rels.findIndex((r) => r.type === "decompose" && r.targetId === id);
  next.entities.nodes.splice(at, 0, { id: nid, label: text }); // une racine remplacée garde sa place parmi les racines
  if (ri >= 0) rels[ri] = { ...rels[ri]!, targetId: nid }; // le nouveau parent prend la place du nœud chez son parent
  rels.push({ sourceId: nid, targetId: id, type: "decompose" });
  return { ok: true, data: next, id: nid };
}

/** Renomme sans changer l'identifiant : les liens et vues restent cohérents (T13). */
export function renameNode(d: ProjectData, id: string, label: string): OpResult {
  const text = label.trim();
  if (!text) return { ok: false, reason: "Intitulé vide." };
  const next = clone(d);
  const n = next.entities.nodes.find((x) => x.id === id);
  if (!n) return { ok: false, reason: `Nœud « ${id} » introuvable.` };
  n.label = text;
  return { ok: true, data: next };
}

const descendants = (d: ProjectData, id: string): Set<string> => {
  const kids = new Map<string, string[]>();
  for (const r of decomposeEdges(d)) (kids.get(r.sourceId) ?? kids.set(r.sourceId, []).get(r.sourceId)!).push(r.targetId);
  const out = new Set<string>();
  const walk = (n: string) => (kids.get(n) ?? []).forEach((c) => !out.has(c) && (out.add(c), walk(c)));
  walk(id);
  return out;
};

/** Déplace une branche sous un nouveau parent (null = devient racine). Refuse tout cycle. L'identifiant est conservé. */
export function moveNode(d: ProjectData, id: string, newParentId: string | null): OpResult {
  if (!d.entities.nodes.some((n) => n.id === id)) return { ok: false, reason: `Nœud « ${id} » introuvable.` };
  if (newParentId !== null) {
    if (!d.entities.nodes.some((n) => n.id === newParentId)) return { ok: false, reason: `Parent « ${newParentId} » introuvable.` };
    if (newParentId === id || descendants(d, id).has(newParentId)) return { ok: false, reason: "Déplacement refusé : une branche ne peut pas devenir sa propre descendante (cycle)." };
  }
  const next = clone(d);
  next.relations.nodeRelations = next.relations.nodeRelations.filter((r) => !(r.type === "decompose" && r.targetId === id));
  if (newParentId !== null) next.relations.nodeRelations.push({ sourceId: newParentId, targetId: id, type: "decompose" });
  if (findCycle(next.relations.nodeRelations.filter((r) => r.type === "decompose").map((r) => [r.sourceId, r.targetId]))) return { ok: false, reason: "Cycle détecté." };
  return { ok: true, data: next };
}

/** Réordonne un nœud parmi ses frères (l'ordre des relations fait foi). direction -1 = monter, +1 = descendre. */
export function reorderNode(d: ProjectData, id: string, direction: -1 | 1): OpResult {
  const rels = d.relations.nodeRelations;
  const idx = rels.findIndex((r) => r.type === "decompose" && r.targetId === id);
  if (idx < 0) return { ok: false, reason: "Ce nœud n'a pas de parent : rien à réordonner." };
  const parent = rels[idx]!.sourceId;
  const sib = rels.map((r, i) => ({ r, i })).filter(({ r }) => r.type === "decompose" && r.sourceId === parent).map(({ i }) => i);
  const pos = sib.indexOf(idx);
  const swap = sib[pos + direction];
  if (swap === undefined) return { ok: false, reason: "Déjà en bout de liste." };
  const next = clone(d);
  [next.relations.nodeRelations[idx], next.relations.nodeRelations[swap]] = [next.relations.nodeRelations[swap]!, next.relations.nodeRelations[idx]!];
  return { ok: true, data: next };
}

export interface DeletePreview {
  nodeId: string;
  descendantIds: string[];
  linkedObjectiveIds: string[];
  relationCount: number;
  /** true si la suppression laisserait des objectifs rattachés à rien. */
  orphanedObjectiveIds: string[];
}

/** Aperçu des dépendances AVANT toute suppression (R11, T14). N'écrit rien. */
export function previewDelete(d: ProjectData, id: string): DeletePreview {
  const desc = [...descendants(d, id)];
  const all = new Set([id, ...desc]);
  const linked = d.entities.objectives.filter((o) => o.nodeIds.some((n) => all.has(n)));
  return {
    nodeId: id,
    descendantIds: desc,
    linkedObjectiveIds: linked.map((o) => o.id),
    relationCount: d.relations.nodeRelations.filter((r) => all.has(r.sourceId) || all.has(r.targetId)).length,
    orphanedObjectiveIds: linked.filter((o) => o.nodeIds.every((n) => all.has(n))).map((o) => o.id),
  };
}

export type DeleteStrategy = "subtree" | "promote-children";

/**
 * Suppression contrôlée : refusée si elle a des dépendances et que `confirmed` n'est pas vrai.
 * Les objectifs liés sont DÉTACHÉS du nœud (jamais supprimés silencieusement).
 * Stratégie : supprimer la branche entière, ou remonter les enfants chez le parent.
 */
export function deleteNode(d: ProjectData, id: string, opts: { confirmed?: boolean; strategy?: DeleteStrategy } = {}): OpResult & { preview: DeletePreview } {
  const preview = previewDelete(d, id);
  if (!d.entities.nodes.some((n) => n.id === id)) return { ok: false, reason: `Nœud « ${id} » introuvable.`, preview };
  const hasDeps = preview.descendantIds.length > 0 || preview.linkedObjectiveIds.length > 0;
  if (hasDeps && !opts.confirmed) return { ok: false, reason: "Confirmation requise : des éléments dépendent de ce nœud.", preview };
  const strategy = opts.strategy ?? "subtree";
  const next = clone(d);
  const parentRel = next.relations.nodeRelations.find((r) => r.type === "decompose" && r.targetId === id);
  const removed = new Set(strategy === "subtree" ? [id, ...preview.descendantIds] : [id]);
  if (strategy === "promote-children") {
    // Les enfants prennent la place du nœud supprimé parmi ses frères (ordre préservé).
    const rels = next.relations.nodeRelations;
    const promoted = rels.filter((r) => r.type === "decompose" && r.sourceId === id);
    const slot = parentRel ? rels.indexOf(rels.find((r) => r === parentRel)!) : -1;
    const rest = rels.filter((r) => !promoted.includes(r));
    if (parentRel && slot >= 0) {
      const at = rest.findIndex((r) => r.type === "decompose" && r.targetId === id);
      rest.splice(at, 0, ...promoted.map((r) => ({ ...r, sourceId: parentRel.sourceId })));
    }
    next.relations.nodeRelations = rest;
  }
  next.entities.nodes = next.entities.nodes.filter((n) => !removed.has(n.id));
  next.relations.nodeRelations = next.relations.nodeRelations.filter((r) => !removed.has(r.sourceId) && !removed.has(r.targetId));
  for (const o of next.entities.objectives) o.nodeIds = o.nodeIds.filter((n) => !removed.has(n));
  return { ok: true, data: next, preview };
}

export interface NodeCoverage { nodeId: string; objectiveIds: string[]; withActivity: number; withAssessment: number; state: "sans objectif" | "non couvert" | "partiel" | "couvert" }

/** Couverture par nœud : états TEXTUELS (pas uniquement couleur). Un objectif est compté une fois. */
export function nodeCoverage(d: ProjectData, variantId?: string): Map<string, NodeCoverage> {
  const acts = variantActivities(d, variantId);
  const asmIds = new Set(variantAssessments(d, variantId).map((a) => a.id));
  const out = new Map<string, NodeCoverage>();
  for (const n of d.entities.nodes) {
    const objs = d.entities.objectives.filter((o) => o.nodeIds.includes(n.id));
    const withActivity = objs.filter((o) => acts.some((a) => a.objectiveIds.includes(o.id))).length;
    const withAssessment = objs.filter((o) => d.relations.assessmentLinks.some((l) => asmIds.has(l.assessmentId) && l.objectiveId === o.id)).length;
    const full = objs.length > 0 && withActivity === objs.length && withAssessment === objs.length;
    const none = objs.length > 0 && withActivity === 0 && withAssessment === 0;
    out.set(n.id, {
      nodeId: n.id,
      objectiveIds: objs.map((o) => o.id),
      withActivity,
      withAssessment,
      state: objs.length === 0 ? "sans objectif" : full ? "couvert" : none ? "non couvert" : "partiel",
    });
  }
  return out;
}

/** Représentation textuelle équivalente (liste indentée), avec état de couverture en toutes lettres. */
export function toOutline(d: ProjectData, collapsed: ReadonlySet<string> = new Set()): string[] {
  const view = buildView(d);
  const cov = nodeCoverage(d);
  return flatten(view.roots, collapsed).map((n) => {
    const c = cov.get(n.id)!;
    // les objectifs sont nommés par leur libellé : un identifiant technique ne dit rien à l'utilisateur
    const names = c.objectiveIds.map((id) => d.entities.objectives.find((o) => o.id === id)?.label ?? id);
    const extra = names.length ? ` [objectifs : ${names.join(" ; ")} ; ${c.state}]` : ` [${c.state}]`;
    const fold = n.children.length && collapsed.has(n.id) ? " (replié)" : "";
    return `${"  ".repeat(n.depth)}- ${n.label}${extra}${fold}`;
  });
}
