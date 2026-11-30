"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import type { ProjectData } from "../../domain";
import { addNode, buildView, deleteNode, flatten, moveNode, nodeCoverage, previewDelete, renameNode, reorderNode, toOutline, type TreeNode } from "../../domain/mindmap/model";
import { renderSvg } from "../../domain/mindmap/svg";
import { downloadText, safeFilename } from "../lib/home";

export interface MindMapProps {
  data: ProjectData;
  /** Reçoit le nouveau contenu du projet et le message à annoncer. L'appelant enregistre et tient l'historique. */
  /** `coalesce` : fusionne avec l'étape d'historique précédente (ajout d'une branche puis saisie de son intitulé = une seule annulation). */
  onChange: (next: ProjectData, message: string, coalesce?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

/**
 * Éditeur de la carte des compétences (F02). La carte est une PROJECTION des nœuds et relations du projet : aucune seconde saisie.
 * Trois vues synchronisées : arbre éditable (référence, accessible au clavier), carte graphique SVG, version textuelle équivalente.
 * Aucun glisser-déposer n'est requis : clavier, boutons et liste « Déplacer sous » font tout.
 */
export function MindMapEditor({ data, onChange, onUndo, onRedo, canUndo, canRedo }: MindMapProps) {
  const [selected, setSelected] = useState("");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const pendingFocus = useRef(false);
  const justAdded = useRef<string | null>(null);
  const cancelled = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const treeRef = useRef<HTMLUListElement>(null);

  const view = useMemo(() => buildView(data), [data]);
  const visible = useMemo(() => flatten(view.roots, collapsed), [view, collapsed]);
  const all = useMemo(() => flatten(view.roots), [view]);
  const cov = useMemo(() => nodeCoverage(data), [data]);
  const outline = useMemo(() => toOutline(data, collapsed).join("\n"), [data, collapsed]);
  const labelOf = (id: string) => data.entities.nodes.find((n) => n.id === id)?.label ?? id;
  const parentOf = (id: string) => data.relations.nodeRelations.find((r) => r.type === "decompose" && r.targetId === id)?.sourceId ?? null;
  const siblingsOf = (id: string): string[] => {
    const p = parentOf(id);
    return p === null ? view.roots.map((r) => r.id) : data.relations.nodeRelations.filter((r) => r.type === "decompose" && r.sourceId === p).map((r) => r.targetId);
  };
  const node = all.find((n) => n.id === selected);

  // la sélection reste valide quand les nœuds changent (suppression, annulation)
  useEffect(() => {
    if (selected && all.some((n) => n.id === selected)) return;
    setSelected(all[0]?.id ?? "");
  }, [all, selected]);

  // rend le focus à l'élément sélectionné après une opération déclenchée au clavier ou par un bouton
  useEffect(() => {
    if (!pendingFocus.current || renaming || toDelete) return;
    pendingFocus.current = false;
    treeRef.current?.querySelector<HTMLElement>(`li[data-id="${CSS.escape(selected)}"]`)?.focus();
  });
  useEffect(() => { if (renaming) { inputRef.current?.focus(); inputRef.current?.select(); } }, [renaming]);

  const say = (m: string) => setNotice(m);
  const refocus = () => { pendingFocus.current = true; };
  function apply(r: { ok: true; data: ProjectData } | { ok: false; reason: string }, message: string, coalesce = false) {
    if (!coalesce) justAdded.current = null;
    if (r.ok) { onChange(r.data, message, coalesce); say(message); } else say(r.reason);
    refocus();
  }

  function addChild(parent: string | null) {
    const r = addNode(data, parent, "Nouvelle branche");
    if (!r.ok || !r.id) { say(r.ok ? "Ajout impossible." : r.reason); return; }
    if (parent) setCollapsed((c) => { const n = new Set(c); n.delete(parent); return n; });
    setSelected(r.id);
    justAdded.current = r.id;
    onChange(r.data, "Branche ajoutée : saisissez son intitulé");
    say("Branche ajoutée : saisissez son intitulé");
    setRenaming(r.id);
  }
  function commitRename(id: string, value: string) {
    setRenaming(null); refocus();
    if (!value.trim() || value.trim() === labelOf(id)) { justAdded.current = null; return; }
    const merge = justAdded.current === id;
    apply(renameNode(data, id, value), `Renommé : ${value.trim()}`, merge);
    justAdded.current = null;
  }
  function startDelete(id: string) {
    const p = previewDelete(data, id);
    if (p.descendantIds.length === 0 && p.linkedObjectiveIds.length === 0) {
      setSelected(parentOf(id) ?? siblingsOf(id).find((x) => x !== id) ?? "");
      apply(deleteNode(data, id), `Supprimé : ${labelOf(id)}. Vous pouvez annuler.`);
    } else setToDelete(id);
  }
  function confirmDelete(strategy: "subtree" | "promote-children") {
    const id = toDelete; setToDelete(null);
    if (!id) return;
    const label = labelOf(id);
    setSelected(parentOf(id) ?? siblingsOf(id).find((x) => x !== id) ?? "");
    apply(deleteNode(data, id, { confirmed: true, strategy }), `Supprimé : ${label}${strategy === "subtree" ? " et sa branche" : ", sous-éléments conservés"}. Vous pouvez annuler.`);
  }
  const toggle = (id: string) => setCollapsed((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  function select(id: string) { setSelected(id); refocus(); }

  function promote(id: string) {
    const p = parentOf(id);
    if (p === null) { say("Déjà au niveau racine."); refocus(); return; }
    apply(moveNode(data, id, parentOf(p)), `${labelOf(id)} remonte d'un niveau`);
  }
  function demote(id: string) {
    const sib = siblingsOf(id), i = sib.indexOf(id);
    if (i <= 0) { say("Aucun frère précédent : rien à faire."); refocus(); return; }
    apply(moveNode(data, id, sib[i - 1]!), `${labelOf(id)} devient enfant de ${labelOf(sib[i - 1]!)}`);
  }

  function onTreeKey(e: KeyboardEvent<HTMLUListElement>) {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT") return;
    const li = t.closest("li");
    if (!li) return;
    const id = li.dataset.id!;
    const idx = visible.findIndex((n) => n.id === id);
    const n = all.find((x) => x.id === id)!;
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") { e.preventDefault(); refocus(); (e.shiftKey ? onRedo : onUndo)(); return; }
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "y") { e.preventDefault(); refocus(); onRedo(); return; }
    if (e.altKey) {
      e.preventDefault();
      if (k === "ArrowUp") apply(reorderNode(data, id, -1), `${labelOf(id)} monte`);
      else if (k === "ArrowDown") apply(reorderNode(data, id, 1), `${labelOf(id)} descend`);
      else if (k === "ArrowLeft") promote(id);
      else if (k === "ArrowRight") demote(id);
      return;
    }
    switch (k) {
      case "ArrowDown": select(visible[Math.min(idx + 1, visible.length - 1)]!.id); break;
      case "ArrowUp": select(visible[Math.max(idx - 1, 0)]!.id); break;
      case "Home": select(visible[0]!.id); break;
      case "End": select(visible[visible.length - 1]!.id); break;
      case "ArrowRight":
        if (n.children.length) { if (collapsed.has(id)) { toggle(id); say("Déplié"); refocus(); } else select(n.children[0]!.id); }
        break;
      case "ArrowLeft":
        if (n.children.length && !collapsed.has(id)) { toggle(id); say("Replié"); refocus(); } else { const p = parentOf(id); if (p) select(p); }
        break;
      case "F2": case "Enter": setSelected(id); cancelled.current = false; setRenaming(id); break;
      case "Insert": case "a": addChild(id); break;
      case "A": { addChild(parentOf(id)); break; }
      case "Delete": startDelete(id); break;
      default: return;
    }
    e.preventDefault();
  }

  const renderNode = (n: TreeNode, level: number, pos: number, size: number): React.ReactNode => {
    const c = cov.get(n.id);
    const open = n.children.length > 0 && !collapsed.has(n.id);
    return (
      <li key={n.id} role="treeitem" data-id={n.id} aria-level={level} aria-posinset={pos} aria-setsize={size}
        aria-selected={n.id === selected} aria-expanded={n.children.length ? !collapsed.has(n.id) : undefined}
        tabIndex={n.id === selected ? 0 : -1} onClick={(e) => { e.stopPropagation(); setSelected(n.id); }}>
        {renaming === n.id ? (
          <input ref={inputRef} type="text" defaultValue={n.label} aria-label="Intitulé du nœud" className="rename"
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") commitRename(n.id, e.currentTarget.value); if (e.key === "Escape") { cancelled.current = true; setRenaming(null); refocus(); } }}
            onBlur={(e) => { if (cancelled.current) { cancelled.current = false; return; } if (renaming === n.id) commitRename(n.id, e.currentTarget.value); }} />
        ) : (
          <span className="label">{n.label}{n.children.length > 0 && !open ? " (replié)" : ""}
            {c && c.objectiveIds.length > 0 && <span className="cov"> · {c.objectiveIds.length} objectif(s) · {c.state}</span>}</span>
        )}
        {open && <ul role="group">{n.children.map((ch, i) => renderNode(ch, level + 1, i + 1, n.children.length))}</ul>}
      </li>
    );
  };

  const delPreview = toDelete ? previewDelete(data, toDelete) : null;
  const svg = useMemo(() => renderSvg(data, { collapsed }), [data, collapsed]);
  const empty = data.entities.nodes.length === 0;
  const subtree = node ? { ...node, depth: 0 } : null;

  return (
    <div className="map">
      <div role="status" aria-live="polite" className="mapnotice">{notice}</div>

      <div className="tools" role="toolbar" aria-label="Actions sur la carte">
        <button type="button" onClick={() => addChild(null)}>Ajouter une compétence principale</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && addChild(node.id)} aria-keyshortcuts="A Insert">Ajouter une branche</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && addChild(parentOf(node.id))} aria-keyshortcuts="Shift+A">Ajouter au même niveau</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => { if (node) { cancelled.current = false; setRenaming(node.id); } }} aria-keyshortcuts="F2 Enter">Renommer</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && apply(reorderNode(data, node.id, -1), `${node.label} monte`)} aria-keyshortcuts="Alt+ArrowUp">Monter</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && apply(reorderNode(data, node.id, 1), `${node.label} descend`)} aria-keyshortcuts="Alt+ArrowDown">Descendre</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && promote(node.id)} aria-keyshortcuts="Alt+ArrowLeft">Remonter d'un niveau</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && demote(node.id)} aria-keyshortcuts="Alt+ArrowRight">Rendre enfant du frère précédent</button>
        <button type="button" className="secondary sm" disabled={!node || node.children.length === 0} onClick={() => { if (node) { toggle(node.id); say(collapsed.has(node.id) ? "Déplié" : "Replié"); refocus(); } }}>{node && collapsed.has(node.id) ? "Déplier" : "Replier"}</button>
        <button type="button" className="secondary sm" disabled={!node} onClick={() => node && startDelete(node.id)} aria-keyshortcuts="Delete">Supprimer</button>
        <button type="button" className="secondary sm" disabled={!canUndo} onClick={() => { refocus(); onUndo(); }} aria-keyshortcuts="Control+Z">Annuler</button>
        <button type="button" className="secondary sm" disabled={!canRedo} onClick={() => { refocus(); onRedo(); }} aria-keyshortcuts="Control+Y">Rétablir</button>
      </div>

      {node && (
        <label className="f move">Déplacer « {node.label} » sous
          <select value="" onChange={(e) => { const v = e.target.value; if (!v) return; apply(moveNode(data, node.id, v === "__root" ? null : v), v === "__root" ? `${node.label} devient une racine` : `${node.label} déplacé sous ${labelOf(v)}`); }}>
            <option value="">Choisir une destination</option>
            <option value="__root">Aucun parent (compétence principale)</option>
            {all.filter((x) => x.id !== node.id).map((x) => <option key={x.id} value={x.id}>{"  ".repeat(x.depth)}{x.label}</option>)}
          </select>
          <span className="hint">Une branche ne peut pas être placée sous l'une de ses propres sous-branches.</span>
        </label>
      )}

      <div className="mapgrid">
        <div>
          <h3 id="h-arbre">Arbre des compétences</h3>
          {empty ? (
            <p className="meta">La carte est vide. Commencez par la compétence principale : la situation professionnelle que vos apprenants doivent savoir traiter.</p>
          ) : (
            <ul ref={treeRef} role="tree" aria-labelledby="h-arbre" className="tree" onKeyDown={onTreeKey}>
              {view.roots.map((r, i) => renderNode(r, 1, i + 1, view.roots.length))}
            </ul>
          )}
          <details className="keys">
            <summary>Raccourcis clavier</summary>
            <ul>
              <li>Flèches haut et bas : se déplacer ; Origine et Fin : premier et dernier élément</li>
              <li>Flèche droite : déplier ou aller au premier enfant ; flèche gauche : replier ou aller au parent</li>
              <li>F2 ou Entrée : renommer (Entrée valide, Échap annule)</li>
              <li>A ou Insertion : ajouter une branche ; Maj+A : ajouter au même niveau</li>
              <li>Suppr : supprimer (confirmation si des éléments en dépendent)</li>
              <li>Alt+flèche haut ou bas : monter ou descendre ; Alt+flèche gauche : remonter d'un niveau ; Alt+flèche droite : devenir enfant du frère précédent</li>
              <li>Ctrl+Z : annuler ; Ctrl+Y ou Ctrl+Maj+Z : rétablir</li>
            </ul>
          </details>
        </div>
        <div>
          <h3>Carte graphique</h3>
          <div className="svgbox" tabIndex={0} role="region" aria-label="Carte graphique : défilement possible au clavier" dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="secondary sm" disabled={empty} onClick={() => downloadText(renderSvg(data, { collapsed }), safeFilename(`${data.project.title} carte`, "svg"), "image/svg+xml")}>Exporter la carte en SVG</button>
            <button type="button" className="secondary sm" disabled={!subtree} onClick={() => subtree && downloadText(renderSvg(data, { roots: [subtree], collapsed, title: `Branche : ${subtree.label}` }), safeFilename(`${data.project.title} branche ${subtree.label}`, "svg"), "image/svg+xml")}>Exporter la branche sélectionnée en SVG</button>
          </div>
          {all.length > 40 && <p className="meta">Cette carte compte {all.length} nœuds : elle sera illisible imprimée en une page. Repliez des branches ou exportez-les une par une.</p>}
        </div>
      </div>

      <details className="outline" open>
        <summary>Version textuelle équivalente de la carte</summary>
        <pre tabIndex={0} aria-label="Liste indentée des nœuds de la carte">{empty ? "(carte vide)" : outline}</pre>
      </details>

      <ConfirmDialog
        open={toDelete !== null} title="Supprimer ce nœud ?" onCancel={() => { setToDelete(null); refocus(); }}
        actions={[
          { label: "Supprimer la branche", onClick: () => confirmDelete("subtree") },
          ...(delPreview && delPreview.descendantIds.length > 0 ? [{ label: "Supprimer le nœud, garder ses sous-éléments", secondary: true, onClick: () => confirmDelete("promote-children") }] : []),
          { label: "Annuler", secondary: true, onClick: () => { setToDelete(null); refocus(); } },
        ]}
      >
        {delPreview && (
          <p>« {labelOf(delPreview.nodeId)} » a {delPreview.descendantIds.length} sous-élément(s) et {delPreview.linkedObjectiveIds.length} objectif(s) lié(s). Les objectifs sont détachés du nœud, jamais supprimés. Vous pourrez annuler avec « Annuler » ou Ctrl+Z.</p>
        )}
      </ConfirmDialog>
    </div>
  );
}
