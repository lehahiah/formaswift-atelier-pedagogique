import { buildView, flatten } from "../../src/domain/mindmap/model.ts";
import { buildSnapshot, type Audience, type ProjectData } from "../../src/domain/index.ts";
import { t01Like } from "../mindmap/src/t01like.ts";

/** Construit l'instantané commun (source unique des exports) pour un projet et un public donnés. */
export function snapshotFor(audience: Audience, data: ProjectData = t01Like(), generatedAt = "2026-11-30T12:00:00Z", variantId?: string) {
  const tree = flatten(buildView(data).roots).map((n) => ({ id: n.id, label: n.label, depth: n.depth }));
  return buildSnapshot(data, { audience, generatedAt, competencyTree: tree, variantId });
}
