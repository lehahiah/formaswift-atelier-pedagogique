import type { ProjectData } from "../../data-model/src/index.ts";
import { t01Like } from "./t01like.ts";

/** Génère une carte volumineuse déterministe (T06 : 150 nœuds), avec libellés accentués et branches longues. */
export function bigMap(nodes = 150, fanout = 4): ProjectData {
  const d = t01Like();
  d.entities.nodes = [{ id: "n0", label: "Compétence principale très étendue" }];
  d.relations.nodeRelations = [];
  for (const k of Object.keys(d.entities) as (keyof typeof d.entities)[]) if (k !== "nodes" && k !== "variants") (d.entities[k] as unknown[]) = [];
  d.relations.assessmentLinks = []; d.relations.pathEdges = [];
  for (let i = 1; i < nodes; i++) {
    const parent = Math.floor((i - 1) / fanout);
    d.entities.nodes.push({ id: `n${i}`, label: `Composante ${i} : décision éclairée et élaboration d’une réponse` });
    d.relations.nodeRelations.push({ sourceId: `n${parent}`, targetId: `n${i}`, type: "decompose" });
  }
  return d;
}
