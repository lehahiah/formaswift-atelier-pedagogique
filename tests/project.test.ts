import { describe, expect, it } from "vitest";
import { canonicalize, computeCoverage, computeDuration, createProject, duplicateProject, exportJson, importJson, summarizeProject, validateProject } from "../src/domain/index.ts";
import { duplicateVariant } from "../src/domain/index.ts";
import { t01 } from "./helpers.ts";

const counter = () => { let n = 0; return (p: string) => `${p}-${++n}`; };

describe("G2-03 création de projet", () => {
  it("un nouveau projet est valide, vide, avec une seule variante et aucune donnée inventée", () => {
    const d = createProject({ title: "  Animer une réunion  ", need: "Réunions efficaces" });
    expect(d.project.title).toBe("Animer une réunion");
    expect(d.project.need).toBe("Réunions efficaces");
    expect(d.project.audience).toBeUndefined();
    expect(d.project.durationTargetMin).toBeNull();
    expect(d.entities.variants).toHaveLength(1);
    const r = validateProject(d);
    expect(r.ok).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(summarizeProject(d)).toMatchObject({ nodes: 0, objectives: 0, variants: 1, activities: 0, durationLabel: "Aucune activité" });
  });

  it("refuse un titre vide ; génère des identifiants distincts", () => {
    expect(() => createProject({ title: "   " })).toThrow();
    expect(createProject({ title: "A" }).project.id).not.toBe(createProject({ title: "A" }).project.id);
  });

  it("un projet vide s'exporte et se réimporte sans perte", async () => {
    const d = createProject({ title: "Vide" });
    const r = await importJson(await exportJson(d));
    expect(r.ok && canonicalize(r.data)).toBe(canonicalize(d));
  });
});

describe("G2-03 duplication de projet (remappage de tous les identifiants)", () => {
  it("aucun identifiant d'origine ne subsiste, le résultat est valide et les calculs sont identiques", () => {
    const src = t01();
    const copy = duplicateProject(src, { title: "Copie de T01", makeId: counter() });
    expect(validateProject(copy).ok).toBe(true);
    expect(copy.project.title).toBe("Copie de T01");
    const ids = (d: typeof src) => new Set<string>([d.project.id, ...Object.values(d.entities).flatMap((col) => (col as any[]).map((x) => x.id).filter(Boolean)), ...d.relations.pathEdges.map((p) => p.id)]);
    const old = ids(src), now = ids(copy);
    expect([...old].filter((x) => now.has(x))).toEqual([]);
    expect(now.size).toBe(old.size);
    expect(computeDuration(copy).totalMin).toBe(computeDuration(src).totalMin);
    expect(computeCoverage(copy).activities).toEqual(computeCoverage(src).activities);
    expect(copy.entities.activities.map((a) => a.title)).toEqual(src.entities.activities.map((a) => a.title));
  });

  it("le projet source n'est jamais modifié, et la copie est indépendante", () => {
    const src = t01();
    const before = canonicalize(src);
    const copy = duplicateProject(src, { makeId: counter() });
    expect(canonicalize(src)).toBe(before);
    copy.entities.activities[0]!.durationMin = 1;
    expect(computeDuration(src).totalMin).toBe(120);
  });

  it("un libellé qui ressemble à un identifiant n'est pas réécrit", () => {
    const src = t01();
    src.entities.nodes[1]!.label = "o1";
    src.project.need = "a1 et s2";
    const copy = duplicateProject(src, { makeId: counter() });
    expect(copy.entities.nodes[1]!.label).toBe("o1");
    expect(copy.project.need).toBe("a1 et s2");
  });

  it("duplique aussi un projet à plusieurs variantes, parcours et liens d'évaluation", () => {
    const r = duplicateVariant(t01(), "v1", "B", "v2");
    if (!r.ok) throw new Error(r.reason);
    r.data.relations.pathEdges.push({ id: "pe1", variantId: "v1", sourceActivityId: "a1", targetActivityId: "a2" });
    const copy = duplicateProject(r.data, { makeId: counter() });
    expect(validateProject(copy).ok).toBe(true);
    expect(copy.entities.variants).toHaveLength(2);
    expect(copy.relations.pathEdges).toHaveLength(1);
    expect(copy.relations.assessmentLinks).toHaveLength(r.data.relations.assessmentLinks.length);
  });

  it("une copie exportée puis réimportée est identique à la copie (identifiants compris)", async () => {
    const copy = duplicateProject(t01(), { makeId: counter() });
    const r = await importJson(await exportJson(copy));
    expect(r.ok && canonicalize(r.data)).toBe(canonicalize(copy));
  });
});

describe("G2-03 synthèse de projet", () => {
  it("T01 : 4 nœuds, 3 objectifs, 5 activités, 2 h 00", () => {
    expect(summarizeProject(t01())).toEqual({ nodes: 4, objectives: 3, variants: 1, activities: 5, resources: 2, assessments: 2, durationLabel: "2 h 00", durationComplete: true });
  });
  it("durée inconnue : jamais zéro implicite", () => {
    const d = t01();
    d.entities.activities[0]!.durationMin = null;
    expect(summarizeProject(d)).toMatchObject({ durationLabel: "1 h 40", durationComplete: false });
  });
});
