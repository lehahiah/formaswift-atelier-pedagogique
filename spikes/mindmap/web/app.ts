/** Interface d'essai G1-02 : arbre ARIA pilotable au clavier + vue SVG + outline texte. Aucune bibliothèque. */
import { fixtureToAtelier, type ProjectData } from "../../../src/domain/index.ts";
import { addNode, buildView, deleteNode, flatten, moveNode, previewDelete, renameNode, reorderNode, toOutline, type TreeNode } from "../../../src/domain/mindmap/model.ts";
import { renderSvg } from "../../../src/domain/mindmap/svg.ts";

declare global { interface Window { __getData: () => ProjectData; __load: (d: ProjectData) => void } }

let data: ProjectData;
let history: ProjectData[] = [];
let future: ProjectData[] = [];
const collapsed = new Set<string>();
let current = "";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const live = $("live");

function announce(msg: string) { live.textContent = ""; setTimeout(() => (live.textContent = msg), 10); }
function commit(next: ProjectData, msg: string) { history.push(data); future = []; data = next; announce(msg); render(); }

function parentOf(id: string): string | null {
  return data.relations.nodeRelations.find((r) => r.type === "decompose" && r.targetId === id)?.sourceId ?? null;
}
function siblings(id: string): string[] {
  const p = parentOf(id);
  return p === null ? buildView(data).roots.map((r) => r.id) : data.relations.nodeRelations.filter((r) => r.type === "decompose" && r.sourceId === p).map((r) => r.targetId);
}

function render() {
  const view = buildView(data);
  const tree = $("tree");
  tree.textContent = "";
  const build = (n: TreeNode, level: number): HTMLLIElement => {
    const li = document.createElement("li");
    li.setAttribute("role", "treeitem");
    li.dataset.id = n.id;
    li.setAttribute("aria-level", String(level));
    li.setAttribute("aria-selected", String(n.id === current));
    li.tabIndex = n.id === current ? 0 : -1;
    if (n.children.length) li.setAttribute("aria-expanded", String(!collapsed.has(n.id)));
    const label = document.createElement("span");
    label.className = "label";
    label.textContent = n.label;
    li.append(label);
    if (n.children.length && !collapsed.has(n.id)) {
      const ul = document.createElement("ul");
      ul.setAttribute("role", "group");
      n.children.forEach((c) => ul.append(build(c, level + 1)));
      li.append(ul);
    }
    return li;
  };
  view.roots.forEach((r) => tree.append(build(r, 1)));
  if (!current || !data.entities.nodes.some((n) => n.id === current)) current = view.roots[0]?.id ?? "";
  tree.querySelectorAll<HTMLLIElement>("li").forEach((li) => {
    const sel = li.dataset.id === current;
    li.tabIndex = sel ? 0 : -1;
    li.setAttribute("aria-selected", String(sel));
  });
  $("svgbox").innerHTML = renderSvg(data, { collapsed });
  $("outline").textContent = toOutline(data, collapsed).join("\n");
  $("count").textContent = String(data.entities.nodes.length);
}

function focusCurrent() { (document.querySelector(`li[data-id="${CSS.escape(current)}"]`) as HTMLElement | null)?.focus(); }
function select(id: string) { current = id; render(); focusCurrent(); }

function startRename(id: string, isNew = false) {
  const li = document.querySelector(`li[data-id="${CSS.escape(id)}"] > .label`) as HTMLElement;
  const input = document.createElement("input");
  input.value = data.entities.nodes.find((n) => n.id === id)!.label;
  input.setAttribute("aria-label", "Intitulé du nœud");
  li.replaceChildren(input);
  input.focus();
  input.select();
  const done = (save: boolean) => {
    if (save && input.value.trim()) {
      const r = renameNode(data, id, input.value);
      if (r.ok) commit(r.data, `Renommé : ${input.value.trim()}`);
    } else if (isNew && !save) {
      render();
    } else render();
    focusCurrent();
  };
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") done(true);
    if (e.key === "Escape") done(false);
  });
  input.addEventListener("blur", () => done(false), { once: true });
}

function confirmDelete(id: string) {
  const p = previewDelete(data, id);
  const dlg = $("dlg") as HTMLDialogElement;
  const hasDeps = p.descendantIds.length + p.linkedObjectiveIds.length > 0;
  const label = data.entities.nodes.find((n) => n.id === id)!.label;
  if (!hasDeps) { const r = deleteNode(data, id); if (r.ok) { commit(r.data, `Supprimé : ${label}`); focusCurrent(); } return; }
  $("dlg-text").textContent = `Supprimer « ${label} » ? ${p.descendantIds.length} sous-élément(s) et ${p.linkedObjectiveIds.length} objectif(s) lié(s) seront affectés. Les objectifs sont détachés, jamais supprimés.`;
  dlg.showModal();
  const close = () => { dlg.close(); focusCurrent(); };
  $("dlg-cancel").onclick = () => { announce("Suppression annulée"); close(); };
  $("dlg-ok").onclick = () => {
    const r = deleteNode(data, id, { confirmed: true, strategy: "subtree" });
    if (r.ok) commit(r.data, `Supprimé : ${label} et sa branche`);
    close();
  };
}

$("tree").addEventListener("keydown", (e) => {
  const target = (e.target as HTMLElement).closest("li") as HTMLElement | null;
  if (!target || (e.target as HTMLElement).tagName === "INPUT") return;
  const id = target.dataset.id!;
  const visible = flatten(buildView(data).roots, collapsed).map((n) => n.id);
  const idx = visible.indexOf(id);
  const node = flatten(buildView(data).roots).find((n) => n.id === id)!;
  const key = e.key;
  if (e.ctrlKey && key.toLowerCase() === "z") { const prev = history.pop(); if (prev) { future.push(data); data = prev; announce("Annulé"); render(); focusCurrent(); } e.preventDefault(); return; }
  if (e.ctrlKey && key.toLowerCase() === "y") { const nx = future.pop(); if (nx) { history.push(data); data = nx; announce("Rétabli"); render(); focusCurrent(); } e.preventDefault(); return; }
  if (e.altKey) {
    let r;
    if (key === "ArrowUp") r = reorderNode(data, id, -1);
    else if (key === "ArrowDown") r = reorderNode(data, id, 1);
    else if (key === "ArrowLeft") { const p = parentOf(id); r = p === null ? { ok: false as const, reason: "Déjà au niveau racine" } : moveNode(data, id, parentOf(p)); }
    else if (key === "ArrowRight") { const sib = siblings(id); const i = sib.indexOf(id); r = i > 0 ? moveNode(data, id, sib[i - 1]!) : { ok: false as const, reason: "Aucun frère précédent" }; }
    else return;
    e.preventDefault();
    if (r.ok) commit(r.data, "Déplacé"); else announce(r.reason);
    focusCurrent();
    return;
  }
  switch (key) {
    case "ArrowDown": select(visible[Math.min(idx + 1, visible.length - 1)]!); break;
    case "ArrowUp": select(visible[Math.max(idx - 1, 0)]!); break;
    case "Home": select(visible[0]!); break;
    case "End": select(visible[visible.length - 1]!); break;
    case "ArrowRight": if (node.children.length) { if (collapsed.has(id)) { collapsed.delete(id); render(); focusCurrent(); announce("Déplié"); } else select(node.children[0]!.id); } break;
    case "ArrowLeft": if (node.children.length && !collapsed.has(id)) { collapsed.add(id); render(); focusCurrent(); announce("Replié"); } else { const p = parentOf(id); if (p) select(p); } break;
    case "F2": case "Enter": startRename(id); break;
    case "Insert": case "a": { const r = addNode(data, id, "Nouvelle branche"); if (r.ok && r.id) { collapsed.delete(id); current = r.id; commit(r.data, "Branche ajoutée"); startRename(r.id, true); } break; }
    case "Delete": confirmDelete(id); break;
    default: return;
  }
  e.preventDefault();
});

$("tree").addEventListener("click", (e) => { const li = (e.target as HTMLElement).closest("li") as HTMLElement | null; if (li) select(li.dataset.id!); });
$("add-root").addEventListener("click", () => { const r = addNode(data, null, "Nouvelle compétence"); if (r.ok && r.id) { current = r.id; commit(r.data, "Compétence ajoutée"); startRename(r.id, true); } });
$("dl-svg").addEventListener("click", () => {
  const blob = new Blob([renderSvg(data, { collapsed })], { type: "image/svg+xml" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "carte.svg"; a.click();
});

window.__getData = () => structuredClone(data);
window.__load = (d) => { data = d; history = []; future = []; collapsed.clear(); current = ""; render(); };

const raw = await (await fetch("./T01_fixture.json")).json();
data = fixtureToAtelier(raw);
render();
