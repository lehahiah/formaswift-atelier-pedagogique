"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import type { ProjectData } from "../../domain";
import { addNode, addSiblingAfter, buildView, deleteNode, flatten, insertParent, moveNode, nodeCoverage, previewDelete, renameNode, reorderNode, toOutline, type TreeNode } from "../../domain/mindmap/model";
import { mapGeometry, renderSvg } from "../../domain/mindmap/svg";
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
  /** Crée un objectif lié au nœud et amène la saisie de son intitulé (section « Objectifs et grains »). */
  onAddObjective?: (nodeId: string) => void;
  /** Nœud sélectionné à la réouverture de l'espace (la sélection survit aux changements d'espace). */
  initialSelected?: string;
  onSelectedChange?: (id: string) => void;
}

/**
 * Éditeur de la carte des compétences (F02). La carte est une PROJECTION des nœuds et relations du projet : aucune seconde saisie.
 * Trois vues synchronisées : arbre éditable (référence, accessible au clavier), carte graphique SVG, version textuelle équivalente.
 * Aucun glisser-déposer n'est requis : clavier, boutons, liste « Déplacer sous » et petits « + » sur la carte font tout.
 */
export function MindMapEditor({ data, onChange, onUndo, onRedo, canUndo, canRedo, onAddObjective, initialSelected, onSelectedChange }: MindMapProps) {
  const [selected, setSelected] = useState(initialSelected ?? "");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [surface, setSurface] = useState<"tree" | "map">("tree");
  const [portrait, setPortrait] = useState(false);
  const [hintHidden, setHintHidden] = useState(false);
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

  // conseil de rotation : petit écran tenu en portrait (la carte graphique et ses « + » y sont à l'étroit)
  useEffect(() => {
    try { setHintHidden(sessionStorage.getItem("fs-map-hint") === "1"); } catch { /* stockage indisponible */ }
    const mq = window.matchMedia("(max-width: 700px) and (orientation: portrait)");
    const on = () => setPortrait(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const hideHint = () => { setHintHidden(true); try { sessionStorage.setItem("fs-map-hint", "1"); } catch { /* ignoré */ } };

  useEffect(() => { if (selected) onSelectedChange?.(selected); }, [selected, onSelectedChange]);

  // la sélection reste valide quand les nœuds changent (suppression, annulation)
  useEffect(() => {
    if (selected && all.some((n) => n.id === selected)) return;
    setSelected(all[0]?.id ?? "");
  }, [all, selected]);

  // rend le focus à l'élément sélectionné après une opération déclenchée au clavier ou par un bouton
  useEffect(() => {
    if (!pendingFocus.current || renaming || toDelete) return;
    pendingFocus.current = false;
    treeRef.current?.querySelector<HTMLElement>(`li[data-id="${CSS.escape(selected)}"]`)?.focus({ preventScroll: true });
  });
  useEffect(() => { if (renaming) { inputRef.current?.focus(); inputRef.current?.select(); inputRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); } }, [renaming]);

  const say = (m: string) => setNotice(m);
  const refocus = () => { pendingFocus.current = true; };
  function apply(r: { ok: true; data: ProjectData } | { ok: false; reason: string }, message: string, coalesce = false) {
    if (!coalesce) justAdded.current = null;
    if (r.ok) { onChange(r.data, message, coalesce); say(message); } else say(r.reason);
    refocus();
  }

  /** Applique l'ajout d'un nœud et ouvre la saisie de son intitulé (sur l'arbre ou directement sur la carte). */
  function finishAdd(r: { ok: boolean; data?: ProjectData; id?: string; reason?: string }, where: "tree" | "map", message: string) {
    if (!r.ok || !r.id || !r.data) { say(r.reason ?? "Ajout impossible."); return; }
    setSelected(r.id);
    justAdded.current = r.id;
    onChange(r.data, `${message} : saisissez son intitulé`);
    say(`${message} : saisissez son intitulé`);
    cancelled.current = false;
    setSurface(where);
    setRenaming(r.id);
  }
  function addChild(parent: string | null, where: "tree" | "map" = "tree") {
    if (parent) setCollapsed((c) => { const n = new Set(c); n.delete(parent); return n; });
    finishAdd(addNode(data, parent, "Nouvelle branche"), where, "Branche ajoutée");
  }
  /** Frère juste après le nœud (une nouvelle racine après une racine). */
  function addSibling(id: string, where: "tree" | "map" = "tree") {
    finishAdd(addSiblingAfter(data, id, "Nouvelle branche"), where, "Branche ajoutée au même niveau");
  }
  /** Nouveau parent au-dessus du nœud : il prend sa place, le nœud et sa descendance deviennent ses enfants. */
  function addParent(id: string, where: "tree" | "map" = "tree") {
    finishAdd(insertParent(data, id, "Nouveau parent"), where, "Parent ajouté au-dessus");
  }
  function startRename(id: string, where: "tree" | "map") { cancelled.current = false; setSurface(where); setRenaming(id); }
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
      case "F2": case "Enter": setSelected(id); startRename(id, "tree"); break;
      case "Insert": case "a": addChild(id); break;
      case "A": addSibling(id); break;
      case "p": case "P": addParent(id); break;
      case "o": case "O": if (onAddObjective) { onAddObjective(id); say("Objectif ajouté : saisissez son intitulé dans la section Objectifs et grains"); } break;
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
        {renaming === n.id && surface === "tree" ? (
          <input ref={inputRef} type="text" defaultValue={n.label} aria-label="Intitulé de la compétence" className="rename"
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
  const geo = useMemo(() => mapGeometry(data, collapsed), [data, collapsed]);
  const activeId = hover && geo.placed.has(hover) ? hover : selected && geo.placed.has(selected) ? selected : null;
  const active = activeId ? geo.placed.get(activeId) ?? null : null;
  const empty = data.entities.nodes.length === 0;
  const subtree = node ? { ...node, depth: 0 } : null;

  return (
    <div className="map">
      <div role="status" aria-live="polite" className="mapnotice">{notice}</div>

      {portrait && !hintHidden && (
        <p className="notice" role="note">
          Pour travailler la carte, tournez votre téléphone en mode paysage : la carte graphique et ses boutons «&nbsp;+&nbsp;» y sont plus faciles à utiliser.
          <span style={{ display: "block", marginTop: 10 }}><button type="button" className="secondary sm" onClick={hideHint}>Masquer ce conseil</button></span>
        </p>
      )}

      <div className="tools" role="toolbar" aria-label="Actions générales sur la carte">
        <button type="button" onClick={() => addChild(null)}>Ajouter une compétence principale</button>
        <button type="button" className="secondary sm" disabled={!canUndo} onClick={() => { refocus(); onUndo(); }} aria-keyshortcuts="Control+Z">Annuler</button>
        <button type="button" className="secondary sm" disabled={!canRedo} onClick={() => { refocus(); onRedo(); }} aria-keyshortcuts="Control+Y">Rétablir</button>
        <span className="meta">Sélectionnez une compétence : les actions qui la concernent sont dans le panneau.</span>
      </div>

      <div className="mapgrid">
        <div>
          {node ? (
            <aside className="nodepanel" aria-label="Nœud sélectionné">
              <span className="plabel">Nœud sélectionné</span>
              <p className="nodename">{node.label}</p>
              {(() => { const ids = cov.get(node.id)?.objectiveIds ?? []; return ids.length > 0
                ? <ul className="chips" aria-label="Objectifs liés">{ids.map((id) => <li key={id}>{data.entities.objectives.find((o) => o.id === id)?.label ?? id}</li>)}</ul>
                : <p className="meta">Aucun objectif lié à cette compétence.</p>; })()}
              <div className="grp" role="group" aria-label="Ajouter">
                <h4>Ajouter</h4>
                <button type="button" className="secondary sm" onClick={() => addChild(node.id)} aria-keyshortcuts="A Insert">Ajouter une branche</button>
                <button type="button" className="secondary sm" onClick={() => addParent(node.id)} aria-keyshortcuts="P">Ajouter un parent</button>
                <button type="button" className="secondary sm" onClick={() => addSibling(node.id)} aria-keyshortcuts="Shift+A">Ajouter au même niveau</button>
                {onAddObjective && <button type="button" className="secondary sm" onClick={() => { onAddObjective(node.id); say(`Objectif ajouté à « ${node.label} » : saisissez son intitulé dans la section Objectifs et grains`); }} aria-keyshortcuts="O">Ajouter un objectif à cette compétence</button>}
              </div>
              <div className="grp" role="group" aria-label="Organiser">
                <h4>Organiser</h4>
                <button type="button" className="secondary sm" onClick={() => startRename(node.id, "tree")} aria-keyshortcuts="F2 Enter">Renommer</button>
                <button type="button" className="secondary sm" onClick={() => apply(reorderNode(data, node.id, -1), `${node.label} monte`)} aria-keyshortcuts="Alt+ArrowUp">Monter</button>
                <button type="button" className="secondary sm" onClick={() => apply(reorderNode(data, node.id, 1), `${node.label} descend`)} aria-keyshortcuts="Alt+ArrowDown">Descendre</button>
                <button type="button" className="secondary sm" onClick={() => promote(node.id)} aria-keyshortcuts="Alt+ArrowLeft">Remonter d'un niveau</button>
                <button type="button" className="secondary sm" onClick={() => demote(node.id)} aria-keyshortcuts="Alt+ArrowRight">Rendre enfant du frère précédent</button>
                <button type="button" className="secondary sm" disabled={node.children.length === 0} onClick={() => { toggle(node.id); say(collapsed.has(node.id) ? "Déplié" : "Replié"); refocus(); }}>{collapsed.has(node.id) ? "Déplier" : "Replier"}</button>
              </div>
              <label className="f move">Déplacer « {node.label} » sous
                <select value="" onChange={(e) => { const v = e.target.value; if (!v) return; apply(moveNode(data, node.id, v === "__root" ? null : v), v === "__root" ? `${node.label} devient une racine` : `${node.label} déplacé sous ${labelOf(v)}`); }}>
                  <option value="">Choisir une destination</option>
                  <option value="__root">Aucun parent (compétence principale)</option>
                  {all.filter((x) => x.id !== node.id).map((x) => <option key={x.id} value={x.id}>{"  ".repeat(x.depth)}{x.label}</option>)}
                </select>
                <span className="hint">Une branche ne peut pas être placée sous l'une de ses propres sous-branches.</span>
              </label>
              <div><button type="button" className="secondary sm danger" onClick={() => startDelete(node.id)} aria-keyshortcuts="Delete">Supprimer</button></div>
            </aside>
          ) : null}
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
              <li>A ou Insertion : ajouter une branche (enfant) ; Maj+A : ajouter un frère juste après ; P : ajouter un parent au-dessus ; O : ajouter un objectif lié à la compétence</li>
              <li>Suppr : supprimer (confirmation si des éléments en dépendent)</li>
              <li>Alt+flèche haut ou bas : monter ou descendre ; Alt+flèche gauche : remonter d'un niveau ; Alt+flèche droite : devenir enfant du frère précédent</li>
              <li>Ctrl+Z : annuler ; Ctrl+Y ou Ctrl+Maj+Z : rétablir</li>
            </ul>
          </details>
        </div>
        <div>
          <h3>Carte graphique</h3>
          <div className="svgbox" tabIndex={0} role="region" aria-label="Carte graphique : défilement possible au clavier">
            <div className="mapwrap" style={{ width: geo.width, height: geo.height }}
              onMouseOver={(e) => { const g = (e.target as Element).closest("[data-node]"); if (g) setHover(g.getAttribute("data-node")); }}
              onMouseLeave={() => setHover(null)}
              onClick={(e) => { const g = (e.target as Element).closest("[data-node]"); if (g) setSelected(g.getAttribute("data-node")!); }}
              onDoubleClick={(e) => { const g = (e.target as Element).closest("[data-node]"); if (g) { const nid = g.getAttribute("data-node")!; setSelected(nid); startRename(nid, "map"); } }}>
              <div dangerouslySetInnerHTML={{ __html: svg }} />
              {active && (
                <>
                  <div className="ring" aria-hidden="true" style={{ left: active.x - 4, top: active.y - 4, width: active.w + 8, height: active.h + 8 }} />
                  {onAddObjective && <button type="button" className="plus obj" style={{ left: active.x + active.w / 2, top: active.y - 4 }}
                    aria-label={`Ajouter un objectif lié à « ${labelOf(activeId!)} »`} title="Ajouter un objectif à cette compétence" onClick={() => { onAddObjective(activeId!); say(`Objectif ajouté à « ${labelOf(activeId!)} » : saisissez son intitulé dans la section Objectifs et grains`); }}>+ Objectif</button>}
                  <button type="button" className="plus" style={{ left: active.x - 6, top: active.y + active.h / 2 }}
                    aria-label={`Ajouter un parent au-dessus de « ${labelOf(activeId!)} »`} title="Ajouter un parent au-dessus" onClick={() => addParent(activeId!, "map")}>+</button>
                  <button type="button" className="plus" style={{ left: active.x + active.w + 6, top: active.y + active.h / 2 }}
                    aria-label={`Ajouter une branche enfant à « ${labelOf(activeId!)} »`} title="Ajouter une branche enfant" onClick={() => addChild(activeId!, "map")}>+</button>
                  <button type="button" className="plus" style={{ left: active.x + active.w / 2, top: active.y + active.h + 4 }}
                    aria-label={`Ajouter une branche au même niveau, après « ${labelOf(activeId!)} »`} title="Ajouter une branche au même niveau" onClick={() => addSibling(activeId!, "map")}>+</button>
                </>
              )}
              {renaming && surface === "map" && geo.placed.get(renaming) && (() => {
                const r = geo.placed.get(renaming)!;
                return (
                  <input ref={inputRef} type="text" className="maprename" aria-label="Intitulé de la compétence" defaultValue={labelOf(renaming)}
                    style={{ left: r.x, top: r.y, width: Math.max(r.w, 200), height: Math.max(r.h, 36) }}
                    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") commitRename(renaming, e.currentTarget.value); if (e.key === "Escape") { cancelled.current = true; setRenaming(null); refocus(); } }}
                    onBlur={(e) => { if (cancelled.current) { cancelled.current = false; return; } commitRename(renaming, e.currentTarget.value); }} />
                );
              })()}
            </div>
          </div>
          <p className="meta">Cliquez une compétence pour la sélectionner : trois « + » apparaissent. Gauche : ajouter un parent au-dessus. Droite : ajouter une branche enfant. Dessous : ajouter une branche au même niveau. Dessus : ajouter un objectif lié à la compétence. Double-clic : renommer.</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="secondary sm" disabled={empty} onClick={() => downloadText(renderSvg(data, { collapsed }), safeFilename(`${data.project.title} carte`, "svg"), "image/svg+xml")}>Télécharger l'image de la carte</button>
            <button type="button" className="secondary sm" disabled={!subtree} onClick={() => subtree && downloadText(renderSvg(data, { roots: [subtree], collapsed, title: `Branche : ${subtree.label}` }), safeFilename(`${data.project.title} branche ${subtree.label}`, "svg"), "image/svg+xml")}>Télécharger l'image de la branche choisie</button>
          </div>
          {all.length > 40 && <p className="meta">Cette carte compte {all.length} éléments : elle sera illisible imprimée en une page. Repliez des branches ou exportez-les une par une.</p>}
        </div>
      </div>

      <details className="outline" open>
        <summary>Version textuelle équivalente de la carte</summary>
        <pre tabIndex={0} aria-label="Liste indentée des compétences de la carte">{empty ? "(carte vide)" : outline}</pre>
      </details>

      <ConfirmDialog
        open={toDelete !== null} title="Supprimer cette compétence ?" onCancel={() => { setToDelete(null); refocus(); }}
        actions={[
          { label: "Supprimer la branche", onClick: () => confirmDelete("subtree") },
          ...(delPreview && delPreview.descendantIds.length > 0 ? [{ label: "Supprimer la compétence, garder ses sous-éléments", secondary: true, onClick: () => confirmDelete("promote-children") }] : []),
          { label: "Annuler", secondary: true, onClick: () => { setToDelete(null); refocus(); } },
        ]}
      >
        {delPreview && (
          <p>« {labelOf(delPreview.nodeId)} » a {delPreview.descendantIds.length} sous-élément(s) et {delPreview.linkedObjectiveIds.length} objectif(s) lié(s). Les objectifs sont détachés de la compétence, jamais supprimés. Vous pourrez annuler avec « Annuler » ou Ctrl+Z.</p>
        )}
      </ConfirmDialog>
    </div>
  );
}
