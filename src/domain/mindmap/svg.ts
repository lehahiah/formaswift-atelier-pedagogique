import type { ProjectData } from "../index.ts";
import { buildView, countNodes, flatten, nodeCoverage, type TreeNode } from "./model.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const GAP_X = 36, GAP_Y = 8, PAD = 20, CHAR_W = 7.2, LINE_H = 15, WRAP = 30;
const SYMBOL: Record<string, string> = { couvert: "✓", partiel: "◐", "non couvert": "✗", "sans objectif": "○" };

interface Placed { node: TreeNode; x: number; y: number; w: number; h: number; lines: string[] }

/** Retour à la ligne glouton (jamais de troncature : le libellé complet reste affiché). */
export function wrapLabel(label: string, max = WRAP): string[] {
  const out: string[] = [];
  let cur = "";
  for (const word of label.split(/\s+/)) {
    if (cur && (cur + " " + word).length > max) { out.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) out.push(cur);
  return out.length ? out : [""];
}

/** Mise en page horizontale : un niveau par colonne, parent centré sur ses enfants visibles, nœuds multi-lignes. */
export function layout(roots: TreeNode[], collapsed: ReadonlySet<string> = new Set(), labelOf: (n: TreeNode) => string = (n) => n.label) {
  const linesOf = (n: TreeNode) => wrapLabel(`${SYMBOL["couvert"]} ${labelOf(n)}`);
  const colW: number[] = [];
  const walkW = (n: TreeNode) => {
    colW[n.depth] = Math.max(colW[n.depth] ?? 0, Math.ceil(Math.max(...linesOf(n).map((l) => l.length)) * CHAR_W) + 24);
    if (!collapsed.has(n.id)) n.children.forEach(walkW);
  };
  roots.forEach(walkW);
  const colX: number[] = [];
  colW.reduce((acc, w, i) => ((colX[i] = acc), acc + w + GAP_X), PAD);
  const placed = new Map<string, Placed>();
  let cursor = PAD;
  const place = (n: TreeNode): number => {
    const vis = collapsed.has(n.id) ? [] : n.children;
    const centers = vis.map(place);
    const lines = linesOf(n);
    const h = lines.length * LINE_H + 12;
    let y: number;
    if (centers.length) y = (centers[0]! + centers[centers.length - 1]!) / 2 - h / 2;
    else { y = cursor; cursor += h + GAP_Y; }
    // un parent plus haut que ses enfants ne doit pas chevaucher le nœud précédent de sa colonne
    placed.set(n.id, { node: n, x: colX[n.depth]!, y, w: colW[n.depth]!, h, lines });
    return y + h / 2;
  };
  roots.forEach(place);
  const maxY = Math.max(cursor, ...[...placed.values()].map((p) => p.y + p.h + GAP_Y));
  const width = (colX[colW.length - 1] ?? PAD) + (colW[colW.length - 1] ?? 0) + PAD;
  return { placed, width, height: maxY + PAD };
}

/** Libellé affiché d'un nœud : le nombre de nœuds masqués s'ajoute quand la branche est repliée. */
export const displayLabel = (n: TreeNode, collapsed: ReadonlySet<string>) => n.label + (collapsed.has(n.id) && n.children.length ? ` (+${countNodes(n.children)})` : "");

/**
 * Géométrie de la carte (positions et dimensions en pixels, identiques à celles du SVG rendu à taille naturelle).
 * Sert à placer des commandes interactives par-dessus la carte graphique.
 */
export function mapGeometry(d: ProjectData, collapsed: ReadonlySet<string> = new Set()) {
  const { placed, width, height } = layout(buildView(d).roots, collapsed, (n) => displayLabel(n, collapsed));
  return { placed, width: Math.ceil(width), height: Math.ceil(height) };
}

/** Rendu SVG autonome : texte réel, titre/description, états en symboles + libellés (pas uniquement couleur). */
export function renderSvg(d: ProjectData, opts: { collapsed?: ReadonlySet<string>; title?: string; roots?: TreeNode[] } = {}): string {
  const collapsed = opts.collapsed ?? new Set<string>();
  const view = buildView(d);
  const roots = opts.roots ?? view.roots;
  const cov = nodeCoverage(d);
  const labelOf = (n: TreeNode) => n.label + (collapsed.has(n.id) && n.children.length ? ` (+${countNodes(n.children)})` : "");
  const { placed, width, height } = layout(roots, collapsed, labelOf);
  const title = opts.title ?? "Carte mentale des compétences";
  const total = flatten(roots, collapsed).length;
  const lines: string[] = [];
  const edges: string[] = [];
  for (const p of placed.values()) {
    if (collapsed.has(p.node.id)) continue;
    for (const c of p.node.children) {
      const q = placed.get(c.id);
      if (!q) continue;
      const x1 = p.x + p.w, y1 = p.y + p.h / 2, x2 = q.x, y2 = q.y + q.h / 2;
      edges.push(`<path d="M${x1} ${y1} C${x1 + GAP_X / 2} ${y1} ${x2 - GAP_X / 2} ${y2} ${x2} ${y2}" fill="none" stroke="#65757D" stroke-width="1.5"/>`);
    }
  }
  for (const p of placed.values()) {
    const c = cov.get(p.node.id)!;
    const dash = c.state === "partiel" ? ' stroke-dasharray="5 3"' : c.state === "non couvert" ? ' stroke-dasharray="2 3"' : "";
    // le symbole d'état remplace le symbole de gabarit dans la première ligne
    const text = wrapLabel(`${SYMBOL[c.state]} ${labelOf(p.node)}`);
    lines.push(
      `<g data-node="${esc(p.node.id)}">` +
        `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="6" fill="#ffffff" stroke="#007A6E" stroke-width="2"${dash}/>` +
        `<text font-family="Manrope, Arial, sans-serif" font-size="12" fill="#2F3E46">${text.map((l, i) => `<tspan x="${p.x + 8}" y="${p.y + 6 + (i + 1) * LINE_H - 3}">${esc(l)}</tspan>`).join("")}</text>` +
        `<title>${esc(p.node.label)} : ${c.state}</title></g>`,
    );
  }
  const desc =
    `${total} nœud(s) affiché(s). Légende : ✓ couvert, ◐ partiellement couvert, ✗ non couvert, ○ sans objectif. ` +
    `Alternative textuelle : liste indentée équivalente dans le document.`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}" height="${Math.ceil(height)}" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}" role="img" aria-labelledby="t d">` +
    `<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>` +
    `<rect width="100%" height="100%" fill="#ffffff"/>${edges.join("")}${lines.join("")}</svg>`
  );
}

export interface SubMap { title: string; roots: TreeNode[]; collapsed: Set<string> }

const rebase = (ns: TreeNode[], depth: number): TreeNode[] => ns.map((n) => ({ ...n, depth, children: rebase(n.children, depth + 1) }));

/**
 * Découpe une grande carte en sous-cartes lisibles (≤ maxNodes nœuds visibles par carte).
 * Dépliage équilibré NIVEAU PAR NIVEAU : on affiche tous les niveaux entiers qui tiennent, on replie
 * les nœuds du dernier niveau affiché, puis chaque branche repliée devient une sous-carte (récursivement).
 * Limite connue : si un seul niveau dépasse maxNodes (éventail trop large), ce niveau est affiché tel quel.
 */
export function splitSubmaps(roots: TreeNode[], maxNodes = 40): SubMap[] {
  const out: SubMap[] = [];
  const make = (title: string, rs: TreeNode[]) => {
    const all = flatten(rs);
    const maxDepth = Math.max(...all.map((n) => n.depth));
    let k = 0;
    while (k < maxDepth && all.filter((n) => n.depth <= k + 1).length <= maxNodes) k++;
    const collapsed = new Set(all.filter((n) => n.depth === k && n.children.length > 0).map((n) => n.id));
    out.push({ title, roots: rs, collapsed });
    for (const n of all.filter((x) => collapsed.has(x.id))) make(`Sous-carte : ${n.label}`, [{ ...n, depth: 0, children: rebase(n.children, 1) }]);
  };
  make("Carte d'ensemble", roots);
  const seen = new Set<string>();
  return out.filter((m) => (seen.has(m.title) ? false : (seen.add(m.title), true)));
}
