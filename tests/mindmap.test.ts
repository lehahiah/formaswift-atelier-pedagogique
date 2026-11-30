import { describe, expect, it } from "vitest";
import { validateProject } from "../src/domain/index.ts";
import { addNode, addSiblingAfter, buildView, countNodes, deleteNode, flatten, insertParent, moveNode, nodeCoverage, previewDelete, renameNode, reorderNode, toOutline } from "../src/domain/mindmap/model.ts";
import { layout, mapGeometry, renderSvg, splitSubmaps, wrapLabel } from "../src/domain/mindmap/svg.ts";
import { bigMap } from "../spikes/mindmap/src/gen.ts";
import { dropAssessment, t01 } from "./helpers.ts";

const okData = (r: { ok: boolean; data?: any; reason?: string }) => {
  expect(r.ok, (r as any).reason).toBe(true);
  return r.data;
};

describe("G1-02 carte : opérations sur T01", () => {
  it("projection : 1 racine, 3 composantes, profondeur 1", () => {
    const v = buildView(t01());
    expect(v.roots).toHaveLength(1);
    expect(v.roots[0]!.children.map((c) => c.label)).toEqual(["Identifier les faits", "Reformuler sans jugement", "Convenir d’une action"]);
    expect(countNodes(v.roots)).toBe(4);
  });

  it("crée une compétence principale puis des branches et sous-branches", () => {
    let d = t01();
    d = okData(addNode(d, null, "Animer une réunion", "k1"));
    d = okData(addNode(d, "k1", "Préparer", "k2"));
    d = okData(addNode(d, "k2", "Définir l’ordre du jour", "k3"));
    expect(buildView(d).roots.map((r) => r.id)).toEqual(["c1", "k1"]);
    expect(buildView(d).roots[1]!.children[0]!.children[0]!.depth).toBe(2);
    expect(validateProject(d).ok).toBe(true);
  });

  it("refuse un intitulé vide, un parent inconnu, un identifiant dupliqué", () => {
    const d = t01();
    expect(addNode(d, "c1", "   ").ok).toBe(false);
    expect(addNode(d, "zz", "x").ok).toBe(false);
    expect(addNode(d, "c1", "x", "c2").ok).toBe(false);
  });

  it("renomme sans changer l'identifiant ; l'outline reflète le nouveau libellé (T13)", () => {
    const d = okData(renameNode(t01(), "c3", "Reformuler avec neutralité"));
    expect(d.entities.nodes.find((n: any) => n.id === "c3").label).toBe("Reformuler avec neutralité");
    expect(toOutline(d).join("\n")).toContain("Reformuler avec neutralité");
    expect(d.entities.objectives.find((o: any) => o.id === "o2").nodeIds).toEqual(["c3"]);
  });

  it("déplace une branche en conservant ses identifiants et ses objectifs", () => {
    const d = okData(moveNode(t01(), "c4", "c2"));
    const c2 = buildView(d).roots[0]!.children.find((c) => c.id === "c2")!;
    expect(c2.children.map((c) => c.id)).toEqual(["c4"]);
    expect(d.entities.objectives.find((o: any) => o.id === "o3").nodeIds).toEqual(["c4"]);
    expect(validateProject(d).ok).toBe(true);
  });

  it("refuse un déplacement qui créerait un cycle (branche sous sa descendante)", () => {
    let d = okData(moveNode(t01(), "c3", "c2"));
    const r = moveNode(d, "c2", "c3");
    expect(r.ok).toBe(false);
    expect(moveNode(d, "c1", "c1").ok).toBe(false);
  });

  it("réordonne les frères au clavier-équivalent (monter/descendre)", () => {
    const d = okData(reorderNode(t01(), "c4", -1));
    expect(buildView(d).roots[0]!.children.map((c) => c.id)).toEqual(["c2", "c4", "c3"]);
    expect(reorderNode(t01(), "c2", -1).ok).toBe(false);
  });

  it("suppression contrôlée : aperçu des dépendances, refus sans confirmation, détachement des objectifs (T14)", () => {
    const d = t01();
    const p = previewDelete(d, "c3");
    expect(p.linkedObjectiveIds).toEqual(["o2"]);
    expect(p.orphanedObjectiveIds).toEqual(["o2"]);
    const refused = deleteNode(d, "c3");
    expect(refused.ok).toBe(false);
    expect(d.entities.nodes).toHaveLength(4);
    const done = deleteNode(d, "c3", { confirmed: true });
    const next = okData(done);
    expect(next.entities.nodes.map((n: any) => n.id)).toEqual(["c1", "c2", "c4"]);
    expect(next.entities.objectives.map((o: any) => o.id)).toEqual(["o1", "o2", "o3"]); // pas de cascade silencieuse
    expect(next.entities.objectives.find((o: any) => o.id === "o2").nodeIds).toEqual([]);
    expect(validateProject(next).ok).toBe(true);
    expect(next.relations.nodeRelations).toHaveLength(2);
  });

  it("suppression d'une feuille sans dépendance : sans confirmation requise", () => {
    let d = okData(addNode(t01(), "c1", "Feuille libre", "f1"));
    expect(deleteNode(d, "f1").ok).toBe(true);
  });

  it("suppression d'un parent : option 'remonter les enfants' conserve les sous-branches", () => {
    let d = okData(moveNode(t01(), "c3", "c2"));
    const next = okData(deleteNode(d, "c2", { confirmed: true, strategy: "promote-children" }));
    expect(buildView(next).roots[0]!.children.map((c) => c.id)).toEqual(["c3", "c4"]);
    const sub = okData(deleteNode(d, "c2", { confirmed: true, strategy: "subtree" }));
    expect(sub.entities.nodes.map((n: any) => n.id)).toEqual(["c1", "c4"]);
  });

  it("couverture par nœud : états textuels", () => {
    const d = t01();
    expect([...nodeCoverage(d).values()].map((c) => [c.nodeId, c.state])).toEqual([["c1", "sans objectif"], ["c2", "couvert"], ["c3", "couvert"], ["c4", "couvert"]]);
    dropAssessment(d, "e1");
    expect(nodeCoverage(d).get("c2")!.state).toBe("partiel");
    d.entities.activities = d.entities.activities.filter((a) => !a.objectiveIds.includes("o3"));
    dropAssessment(d, "e2");
    expect(nodeCoverage(d).get("c4")!.state).toBe("non couvert");
  });

  it("l'outline textuel est équivalent à l'arbre (même nombre de lignes, repli signalé)", () => {
    const d = t01();
    expect(toOutline(d)).toHaveLength(4);
    expect(toOutline(d, new Set(["c1"]))).toHaveLength(1);
    expect(toOutline(d, new Set(["c1"]))[0]).toContain("(replié)");
  });
});

describe("G1-02 SVG et grande carte (T06)", () => {
  it("SVG T01 : texte réel, titre, description, légende, états en symboles", () => {
    const svg = renderSvg(t01());
    expect(svg).toContain("<title id=\"t\">");
    expect(svg).toContain("Reformuler sans jugement");
    expect(svg).toContain("Convenir d’une action");
    expect(svg).toMatch(/✓/);
    expect(svg).toContain("Légende");
    expect(svg.match(/data-node=/g)).toHaveLength(4);
  });

  it("échappe le XML dans les libellés", () => {
    const d = okData(renameNode(t01(), "c2", `A & B <b> "q"`));
    const svg = renderSvg(d);
    expect(svg).toContain("A &amp; B &lt;b&gt; &quot;q&quot;");
    expect(svg).not.toContain("<b>");
  });

  it("150 nœuds : projection, outline et SVG générés rapidement, sans doublon de nœud", () => {
    const d = bigMap(150);
    expect(validateProject(d).ok).toBe(true);
    const t0 = performance.now();
    const v = buildView(d);
    const svg = renderSvg(d);
    const ms = performance.now() - t0;
    expect(countNodes(v.roots)).toBe(150);
    expect(svg.match(/data-node=/g)).toHaveLength(150);
    expect(toOutline(d)).toHaveLength(150);
    expect(ms).toBeLessThan(1000);
    console.log(`T06 150 nœuds : ${ms.toFixed(1)} ms, SVG ${(svg.length / 1024).toFixed(0)} Ko`);
  });

  it("repli : les branches repliées ne sont pas dessinées et affichent leur effectif", () => {
    const d = bigMap(150);
    const collapsed = new Set(["n1", "n2", "n3", "n4"]);
    const svg = renderSvg(d, { collapsed });
    expect(svg.match(/data-node=/g)!.length).toBeLessThan(20);
    expect(svg).toMatch(/\(\+\d+\)/);
  });

  it("sous-cartes : aucune carte > 40 nœuds visibles, chaque nœud apparaît quelque part", () => {
    const d = bigMap(150);
    const maps = splitSubmaps(buildView(d).roots, 40);
    expect(maps.length).toBeGreaterThan(1);
    const seen = new Set<string>();
    for (const m of maps) {
      const vis = flatten(m.roots, m.collapsed);
      expect(vis.length).toBeLessThanOrEqual(40);
      vis.forEach((n) => seen.add(n.id));
    }
    expect(seen.size).toBe(150);
  });

  it("carte d'ensemble équilibrée : tous les nœuds repliés sont au même niveau", () => {
    const [overview] = splitSubmaps(buildView(bigMap(150)).roots, 40);
    const all = flatten(overview!.roots);
    const depths = new Set(all.filter((n) => overview!.collapsed.has(n.id)).map((n) => n.depth));
    expect(depths.size).toBe(1);
  });

  it("la mise en page ne fait pas se chevaucher deux nœuds d'une même colonne (libellés multi-lignes)", () => {
    const { placed } = layout(buildView(bigMap(150)).roots);
    const byCol = new Map<number, { y: number; h: number }[]>();
    for (const p of placed.values()) (byCol.get(p.x) ?? byCol.set(p.x, []).get(p.x)!).push({ y: p.y, h: p.h });
    for (const items of byCol.values()) {
      const s = [...items].sort((a, b) => a.y - b.y);
      for (let i = 1; i < s.length; i++) expect(s[i]!.y - (s[i - 1]!.y + s[i - 1]!.h)).toBeGreaterThanOrEqual(0);
    }
  });

  it("retour à la ligne : jamais de troncature, aucune ligne > 30 caractères sauf mot isolé", () => {
    const label = "Composante 1 : décision éclairée et élaboration d’une réponse";
    const lines = wrapLabel(label);
    expect(lines.join(" ")).toBe(label);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((l) => l.length <= 30)).toBe(true);
  });
});

describe("G2-04 ajouter un frère après, ou un parent au-dessus (comme un logiciel de carte mentale)", () => {
  const order = (d: any, parent: string) => d.relations.nodeRelations.filter((r: any) => r.type === "decompose" && r.sourceId === parent).map((r: any) => d.entities.nodes.find((n: any) => n.id === r.targetId).label);

  it("un frère s'insère juste après le nœud, pas à la fin", () => {
    const d = okData(addSiblingAfter(t01(), "c2", "Nouveau frère", "k1"));
    expect(order(d, "c1")).toEqual(["Identifier les faits", "Nouveau frère", "Reformuler sans jugement", "Convenir d’une action"]);
    expect(validateProject(d).ok).toBe(true);
  });

  it("frère d'une racine : une nouvelle racine juste après elle, ordre des racines conservé", () => {
    let d = okData(addNode(t01(), null, "Seconde racine", "r2"));
    d = okData(addSiblingAfter(d, "c1", "Racine intermédiaire", "r1b"));
    expect(buildView(d).roots.map((r) => r.id)).toEqual(["c1", "r1b", "r2"]);
  });

  it("un parent s'insère au-dessus : il prend la place du nœud parmi ses frères et garde toute sa descendance", () => {
    let d = okData(moveNode(t01(), "c4", "c3")); // c1 → [c2, c3 → c4]
    d = okData(insertParent(d, "c3", "Étape intermédiaire", "k2"));
    expect(order(d, "c1")).toEqual(["Identifier les faits", "Étape intermédiaire"]);
    expect(order(d, "k2")).toEqual(["Reformuler sans jugement"]);
    expect(order(d, "c3")).toEqual(["Convenir d’une action"]);
    expect(validateProject(d).ok).toBe(true);
    expect(d.entities.nodes.map((n: any) => n.id).sort()).toEqual(["c1", "c2", "c3", "c4", "k2"]);
  });

  it("le parent inséré garde les identifiants, les objectifs liés restent liés au même nœud", () => {
    const before = t01();
    const d = okData(insertParent(before, "c3", "Au-dessus", "k3"));
    expect(d.entities.objectives).toEqual(before.entities.objectives);
    expect(d.entities.nodes.filter((n: any) => n.id !== "k3")).toEqual(before.entities.nodes);
  });

  it("parent d'une racine : une nouvelle racine au-dessus, à la même place parmi les racines", () => {
    let d = okData(addNode(t01(), null, "Autre racine", "r2"));
    d = okData(insertParent(d, "c1", "Super compétence", "k4"));
    expect(buildView(d).roots.map((r) => r.id)).toEqual(["k4", "r2"]);
    expect(buildView(d).roots[0]!.children.map((c) => c.id)).toEqual(["c1"]);
    expect(buildView(d).roots[0]!.children[0]!.children).toHaveLength(3);
    expect(validateProject(d).ok).toBe(true);
  });

  it("refus : intitulé vide, nœud inconnu, identifiant déjà utilisé ; données source intactes", () => {
    const d = t01();
    const snap = JSON.stringify(d);
    expect(insertParent(d, "c2", "  ").ok).toBe(false);
    expect(insertParent(d, "zz", "x").ok).toBe(false);
    expect(insertParent(d, "c2", "x", "c3").ok).toBe(false);
    expect(addSiblingAfter(d, "c2", "").ok).toBe(false);
    expect(addSiblingAfter(d, "zz", "x").ok).toBe(false);
    expect(addSiblingAfter(d, "c2", "x", "c1").ok).toBe(false);
    expect(JSON.stringify(d)).toBe(snap);
  });

  it("la géométrie correspond au SVG rendu : même nombre de nœuds, mêmes dimensions", () => {
    const d = t01();
    const g = mapGeometry(d);
    const svg = renderSvg(d);
    expect(g.placed.size).toBe(4);
    expect(svg).toContain(`width="${g.width}" height="${g.height}"`);
    for (const p of g.placed.values()) expect(svg).toContain(`x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}"`);
  });
});
