import { describe, expect, it } from "vitest";
import {
  addActivity, addCriterion, adaptationInfo, createVersion, deleteActivity, deleteVersion, mergeVersion, moveActivity, projectVersion, referenceId, removeCriterion,
  setVersionJustification, setVersionNeeds, documentBlocks, inlineText, type Block, setVersionObjectiveLevel, updateActivity, validateProject, versionDiff, versionDurations, renameVersion, type ProjectData,
} from "../src/domain/index.ts";
import { t01 } from "./helpers.ts";

const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => { if (!r.ok) throw new Error((r as unknown as { reason: string }).reason); return r as Extract<T, { ok: true }>; };
const withVersion = () => { const d = t01(); const r = ok(createVersion(d, "Groupe managers", "Managers déjà formés à l'écoute ; besoin de pratique.")); return { d: r.data, vid: r.versionId! }; };
/** Applique une opération du déroulé dans la vue de la version, puis la reporte (comme le fait l'atelier). */
const inVersion = (d: ProjectData, vid: string, op: (view: ProjectData) => { ok: boolean; data?: ProjectData }) => {
  const r = op(projectVersion(d, vid)); if (!r.ok || !r.data) throw new Error("opération refusée"); return mergeVersion(d, vid, r.data);
};
const copyOf = (d: ProjectData, vid: string, srcId: string) => Object.entries(d.entities.variants.find((v) => v.id === vid)!.origin!).find(([, s]) => s === srcId)![0];
const refPart = (d: ProjectData) => { const p = projectVersion(d, referenceId(d)); return JSON.stringify([p.entities.sequences, p.entities.activities, p.entities.assessments, p.entities.criteria, p.relations.assessmentLinks]); };

describe("G2-31 versions adaptées : création et vue", () => {
  it("crée une copie complète de la référence, reliée à ses originaux, avec l'analyse des besoins ; le projet reste valide", () => {
    const { d, vid } = withVersion();
    const v = d.entities.variants.find((x) => x.id === vid)!;
    expect(v.name).toBe("Groupe managers");
    expect(v.needs).toBe("Managers déjà formés à l'écoute ; besoin de pratique.");
    expect(Object.values(v.origin!).sort()).toEqual(["a1", "a2", "a3", "a4", "a5", "e1", "e1-k1", "e2", "e2-k1", "e2-k2", "s1", "s2"]);
    expect(validateProject(d).errors).toEqual([]);
    expect(versionDiff(d, vid)).toEqual([]);
  });

  it("la vue d'une version ne contient que son déroulé, et reste un projet valide", () => {
    const { d, vid } = withVersion();
    const view = projectVersion(d, vid);
    expect(view.entities.variants.map((v) => v.id)).toEqual([vid]);
    expect(view.entities.activities).toHaveLength(5);
    expect(view.entities.activities.every((a) => !["a1", "a2", "a3", "a4", "a5"].includes(a.id))).toBe(true);
    expect(view.entities.assessments).toHaveLength(2);
    expect(validateProject(view).errors).toEqual([]);
    expect(projectVersion(d, referenceId(d)).entities.activities.map((a) => a.id)).toEqual(["a1", "a2", "a3", "a4", "a5"]);
  });

  it("modifier la version ne touche jamais la référence", () => {
    const { d, vid } = withVersion();
    const before = refPart(d);
    let n = inVersion(d, vid, (v) => updateActivity(v, copyOf(d, vid, "a3"), { durationMin: 60, format: "situation" }));
    n = inVersion(n, vid, (v) => deleteActivity(v, copyOf(d, vid, "a5")));
    n = inVersion(n, vid, (v) => addActivity(v, copyOf(d, vid, "s2"), "Jeu de rôle filmé"));
    expect(refPart(n)).toBe(before);
    expect(validateProject(n).errors).toEqual([]);
  });

  it("la vue de la référence puis sa fusion sans changement laisse le projet identique", () => {
    const { d, vid } = withVersion();
    expect(mergeVersion(d, referenceId(d), projectVersion(d, referenceId(d)))).toEqual(d);
    expect(mergeVersion(d, vid, projectVersion(d, vid))).toEqual(d);
  });
});

describe("G2-31 écarts calculés avec la référence", () => {
  it("durée, format, lieu, intitulé : un écart par changement, avec l'ancienne et la nouvelle valeur", () => {
    const { d, vid } = withVersion();
    const n = inVersion(d, vid, (v) => updateActivity(v, copyOf(d, vid, "a3"), { durationMin: 60, format: "situation", location: "distance", synchronization: "synchrone", title: "Simulation longue" }));
    const diff = versionDiff(n, vid);
    expect(diff.map((x) => x.kind).sort()).toEqual(["durée", "format", "intitulé", "lieu"]);
    expect(diff.find((x) => x.kind === "durée")!.text).toBe("« Simulation longue » : 30 min → 60 min (+30 min)");
    expect(diff.find((x) => x.kind === "format")!.text).toBe("« Simulation longue » : format à préciser → mise en situation");
    expect(diff.find((x) => x.kind === "lieu")!.text).toBe("« Simulation longue » : lieu à préciser → à distance (synchrone)");
    expect(diff.find((x) => x.kind === "intitulé")!.text).toBe("« Simulation guidée » renommée « Simulation longue »");
    expect(versionDurations(n, vid)).toEqual({ version: 150, reference: 120 });
  });

  it("activité ajoutée, activité retirée, activité déplacée", () => {
    const { d, vid } = withVersion();
    let n = inVersion(d, vid, (v) => deleteActivity(v, copyOf(d, vid, "a1")));
    n = inVersion(n, vid, (v) => { const r = addActivity(v, copyOf(d, vid, "s2"), "Jeu de rôle filmé"); return r.ok ? updateActivity(r.data, r.id!, { durationMin: 40 }) : r; });
    n = inVersion(n, vid, (v) => moveActivity(v, copyOf(d, vid, "a5"), -1));
    const texts = versionDiff(n, vid).map((x) => x.text);
    expect(texts).toContain("Activité retirée : « Positionnement et analyse » (20 min)");
    expect(texts).toContain("Activité ajoutée : « Jeu de rôle filmé » (40 min), séquence « Pratiquer »");
    expect(texts).toContain("« Synthèse et plan d’action » déplacée dans la séquence « Pratiquer »");
    expect(texts.filter((t) => t.includes("déplacée"))).toHaveLength(1);
  });

  it("une activité qui change de séquence est signalée comme déplacée vers l'autre séquence", () => {
    const { d, vid } = withVersion();
    const n = inVersion(d, vid, (v) => moveActivity(v, copyOf(d, vid, "a3"), -1));
    expect(versionDiff(n, vid).map((x) => x.text)).toEqual(["« Simulation guidée » déplacée vers la séquence « Analyser »"]);
  });

  it("critères d'évaluation ajoutés ou retirés", () => {
    const { d, vid } = withVersion();
    let n = inVersion(d, vid, (v) => addCriterion(v, copyOf(d, vid, "e2"), "Ton calme et posé"));
    n = inVersion(n, vid, (v) => removeCriterion(v, copyOf(d, vid, "e2-k2")));
    const diff = versionDiff(n, vid);
    expect(diff).toHaveLength(1);
    expect(diff[0]!.text).toBe("Critères de l'évaluation de « Simulation intégrée et feedback » : ajout de « Ton calme et posé » ; retrait de « Action précise avec échéance »");
  });

  it("niveau visé propre à la version, appliqué dans sa vue, sans changer l'objectif commun", () => {
    const { d, vid } = withVersion();
    const n = ok(setVersionObjectiveLevel(d, vid, "o1", 5)).data;
    expect(versionDiff(n, vid).map((x) => x.text)).toEqual(["« Distinguer faits et interprétations » : niveau visé 4 · Analyser → 5 · Évaluer"]);
    expect(projectVersion(n, vid).entities.objectives.find((o) => o.id === "o1")!.bloomLevel).toBe(5);
    expect(n.entities.objectives.find((o) => o.id === "o1")!.bloomLevel).toBeUndefined();
    expect(setVersionObjectiveLevel(n, vid, "o1", 7).ok).toBe(false);
    expect(versionDiff(ok(setVersionObjectiveLevel(n, vid, "o1", null)).data, vid)).toEqual([]);
  });

  it("chaque écart garde sa justification ; un texte vide la retire", () => {
    const { d, vid } = withVersion();
    let n = inVersion(d, vid, (v) => updateActivity(v, copyOf(d, vid, "a3"), { durationMin: 60 }));
    const key = versionDiff(n, vid)[0]!.key;
    n = ok(setVersionJustification(n, vid, key, "Le groupe a besoin de plus de pratique.")).data;
    expect(versionDiff(n, vid)[0]!.why).toBe("Le groupe a besoin de plus de pratique.");
    expect(adaptationInfo(n, vid)).toEqual({ version: "Groupe managers", needs: "Managers déjà formés à l'écoute ; besoin de pratique.", items: [{ text: "« Simulation guidée » : 30 min → 60 min (+30 min)", why: "Le groupe a besoin de plus de pratique." }] });
    n = ok(setVersionJustification(n, vid, key, " ")).data;
    expect(versionDiff(n, vid)[0]!.why).toBeUndefined();
    expect("justifications" in n.entities.variants.find((v) => v.id === vid)!).toBe(false);
  });
});

describe("G2-31 gestion des versions", () => {
  it("la référence ne s'adapte pas, ne se supprime pas, et n'a pas de résumé d'adaptation", () => {
    const { d } = withVersion();
    const ref = referenceId(d);
    expect(setVersionNeeds(d, ref, "x").ok).toBe(false);
    expect(deleteVersion(d, ref).ok).toBe(false);
    expect(adaptationInfo(d, ref)).toBeUndefined();
    expect(versionDiff(d, ref)).toEqual([]);
  });

  it("renommer, modifier les besoins, supprimer : la suppression retire tout le déroulé de la version et rien d'autre", () => {
    const { d, vid } = withVersion();
    let n = ok(renameVersion(d, vid, "Groupe B")).data;
    n = ok(setVersionNeeds(n, vid, "")).data;
    const v = n.entities.variants.find((x) => x.id === vid)!;
    expect(v.name).toBe("Groupe B"); expect("needs" in v).toBe(false);
    expect(renameVersion(n, vid, " ").ok).toBe(false);
    const del = ok(deleteVersion(n, vid)).data;
    expect(del).toEqual(t01());
  });

  it("un projet avec versions s'enregistre et se relit ; un niveau hors limites est refusé à la relecture", () => {
    const { d, vid } = withVersion();
    const n = ok(setVersionJustification(ok(setVersionObjectiveLevel(d, vid, "o2", 6)).data, vid, "lvl:o2", "Public expérimenté.")).data;
    expect(validateProject(JSON.parse(JSON.stringify(n))).ok).toBe(true);
    const bad = JSON.parse(JSON.stringify(n)); bad.entities.variants[1].objectiveLevels.o2 = 8;
    expect(validateProject(bad).ok).toBe(false);
  });
});

const text = (bs: Block[]) => textRaw(bs).replace(/\u00a0/g, " ");
const textRaw = (bs: Block[]) => bs.map((b) => b.t === "p" ? inlineText(b.inline) : b.t === "ul" ? b.items.map((i) => inlineText(i.inline)).join("\n") : b.t === "table" ? [b.headers.join(" | "), ...b.rows.map((r) => r.map(inlineText).join(" | "))].join("\n") : "text" in b ? b.text : "").join("\n");

describe("G2-31 versions adaptées dans les documents", () => {
  const adapted = () => {
    const { d, vid } = withVersion();
    let n = inVersion(d, vid, (v) => updateActivity(v, copyOf(d, vid, "a3"), { durationMin: 60 }));
    n = inVersion(n, vid, (v) => deleteActivity(v, copyOf(d, vid, "a5")));
    n = ok(setVersionJustification(n, vid, `dur:a3`, "Le groupe a besoin de plus de pratique.")).data;
    return { n, vid, view: projectVersion(n, vid), info: adaptationInfo(n, vid)! };
  };
  const org = { name: "OF Exemple", author: "Camille Martin" };

  it("les guillemets des écarts gardent leurs espaces insécables dans le document", () => {
    const { view, info } = adapted();
    expect(textRaw(documentBlocks(view, {}, "syllabus", undefined, info))).toContain("«\u00a0Simulation guidée\u00a0» : 30 min");
  });

  it("syllabus et dossier concepteur : mention de version, puis section « Adaptations au groupe » avec besoins, écarts et justifications", () => {
    const { view, info } = adapted();
    for (const kind of ["syllabus", "concepteur"] as const) {
      const bs = documentBlocks(view, org, kind, "2026-12-02T00:00:00Z", info);
      const t = text(bs);
      expect(t).toContain("Établi par : OF Exemple, Camille Martin\nVersion adaptée : Groupe managers");
      expect(bs.some((b) => b.t === "h" && b.text === "Adaptations au groupe")).toBe(true);
      expect(t).toContain("Analyse des besoins : Managers déjà formés à l'écoute ; besoin de pratique.");
      expect(t).toContain("« Simulation guidée » : 30 min → 60 min (+30 min). Pourquoi : Le groupe a besoin de plus de pratique.");
      expect(t).toContain("Activité retirée : « Synthèse et plan d’action » (10 min)");
      expect(bs.at(-1)!.t).toBe("foot");
    }
  });

  it("programme et dossier apprenant : seulement la mention de version, jamais les écarts ni l'analyse des besoins", () => {
    const { view, info } = adapted();
    for (const kind of ["programme", "apprenant"] as const) {
      const t = text(documentBlocks(view, org, kind, "2026-12-02T00:00:00Z", info));
      expect(t).toContain("Version adaptée : Groupe managers");
      expect(t).not.toContain("Adaptations au groupe");
      expect(t).not.toContain("Pourquoi");
      expect(t).not.toContain("Managers déjà formés");
    }
  });

  it("le document d'une version ne montre que son déroulé ; celui de la référence n'a aucune mention de version", () => {
    const { n, view, info } = adapted();
    const t = text(documentBlocks(view, org, "syllabus", undefined, info));
    expect(t).toContain("Simulation guidée | à préciser | 60 min");
    expect(t).not.toContain("Synthèse et plan d’action |");
    const ref = text(documentBlocks(projectVersion(n, referenceId(n)), org, "syllabus"));
    expect(ref).not.toContain("Version adaptée");
    expect(ref).toContain("Synthèse et plan d’action");
    expect(ref).toContain("Simulation guidée | à préciser | 30 min");
  });
});
