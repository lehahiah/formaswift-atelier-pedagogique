import { describe, expect, it } from "vitest";
import { dossierBlocks, inlineText, programmeBlocks, validateProject, type Block, type ProjectData } from "../src/domain/index.ts";
import { assessmentLevels, evaluationSummary, methodAdvice, methodLevel, METHODS_BY_LEVEL, setAssessmentMethods, suggestMethods } from "../src/domain/assessmentMethods.ts";
import { t01 } from "./helpers.ts";

const NOW = new Date("2026-12-03T10:00:00Z");
const set = (d: ProjectData, id: string, m: string[], kept = false) => { const r = setAssessmentMethods(d, id, m, { kept }); if (!r.ok) throw new Error(r.reason); return r.data; };
const text = (bs: Block[]): string => bs.map((b) => {
  if (b.t === "ul") return b.items.map((i) => inlineText(i.inline)).join("\n");
  if (b.t === "table") return b.rows.map((r) => r.map((c) => inlineText(c)).join(" | ")).join("\n");
  return "inline" in b ? inlineText((b as { inline: Parameters<typeof inlineText>[0] }).inline) : "";
}).join("\n");
const codes = (d: ProjectData) => validateProject(d).warnings.filter((w) => w.code === "EVALUATION_MODALITE_NIVEAU");

describe("G2-34 modalités d'évaluation : correspondance", () => {
  it("six niveaux, quatre modalités chacun, sans doublon, et chaque modalité de la table retrouve son niveau", () => {
    expect(METHODS_BY_LEVEL.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6]);
    const all = METHODS_BY_LEVEL.flatMap((l) => l.methods);
    expect(new Set(all).size).toBe(all.length);
    for (const l of METHODS_BY_LEVEL) { expect(l.methods).toHaveLength(4); for (const m of l.methods) expect(methodLevel(m), m).toBe(l.level); }
  });

  it("methodLevel : casse et accents ignorés, mots reconnus (le plus haut l'emporte), null si inconnu", () => {
    expect(methodLevel("qcm")).toBe(1);
    expect(methodLevel("ETUDE DE CAS")).toBe(4);
    expect(methodLevel("Jeu de rôle")).toBe(3);
    expect(methodLevel("Questionnaire en ligne")).toBe(1);
    expect(methodLevel("Mise en situation puis soutenance")).toBe(5);
    expect(methodLevel("Grille maison")).toBeNull();
  });

  it("suggestMethods : niveau le plus haut d'abord, le plus bas en second s'il diffère, null sans niveau", () => {
    expect(suggestMethods([])).toBeNull();
    expect(suggestMethods([null])).toBeNull();
    const s = suggestMethods([2, 4, null])!;
    expect(s).toMatchObject({ level: 4, name: "Analyser", lower: { level: 2, name: "Comprendre" } });
    expect(s.methods[0]).toBe("Étude de cas");
    expect(suggestMethods([3, 3])!.lower).toBeUndefined();
  });

  it("assessmentLevels : niveau choisi par le concepteur, sinon celui du verbe", () => {
    const d = t01();
    expect(assessmentLevels(d, "e1")).toEqual([{ objectiveId: "o1", label: "Distinguer faits et interprétations", level: 4 }]);
    d.entities.objectives[0]!.bloomLevel = 6;
    expect(assessmentLevels(d, "e1")[0]!.level).toBe(6);
  });
});

describe("G2-34 modalités d'évaluation : choix et conseil", () => {
  it("setAssessmentMethods : sans doublon (casse, espaces), liste vide efface le champ, projet valide", () => {
    let d = set(t01(), "e1", ["QCM", " qcm ", "Étude  de cas"]);
    expect(d.entities.assessments[0]!.methods).toEqual(["QCM", "Étude de cas"]);
    expect(validateProject(d).errors).toEqual([]);
    d = set(d, "e1", []);
    expect("methods" in d.entities.assessments[0]!).toBe(false);
    expect(setAssessmentMethods(t01(), "zz", ["QCM"]).ok).toBe(false);
  });

  it("conseil quand la modalité reste deux marches sous le niveau visé, avec une proposition du bon niveau ; dans les Contrôles aussi", () => {
    const d = set(t01(), "e1", ["QCM"]); // o1 Distinguer : niveau 4
    expect(methodAdvice(d, "e1")).toEqual({ objectiveLabel: "Distinguer faits et interprétations", objectiveLevel: 4, methodsLevel: 1, methods: ["QCM"], proposal: "Étude de cas" });
    const w = codes(d);
    expect(w).toHaveLength(1);
    expect(w[0]!.message).toContain("(niveau 4, Analyser) repose sur « QCM », plutôt adapté au niveau 1 (Se souvenir). Proposition : Étude de cas.");
    expect(w[0]!.path).toBe("assessments.e1");
  });

  it("pas de conseil : écart d'une marche, une modalité du bon niveau parmi plusieurs, modalité inconnue ; modalité gardée : conseil masqué, Contrôles maintenus", () => {
    expect(methodAdvice(set(t01(), "e1", ["Exercice pratique"]), "e1")).toBeNull(); // 3 pour 4
    expect(methodAdvice(set(t01(), "e1", ["QCM", "Étude de cas"]), "e1")).toBeNull();
    expect(methodAdvice(set(t01(), "e1", ["QCM", "Grille maison"]), "e1")).toBeNull();
    const kept = set(t01(), "e1", ["QCM"], true);
    expect(methodAdvice(kept, "e1")).toBeNull();
    expect(codes(kept)).toHaveLength(1); // gardée : plus de conseil sous l'évaluation, mais toujours visible dans les Contrôles
    expect(methodAdvice(t01(), "e1")).toBeNull(); // pas de modalité
  });

  it("changer de modalités relance le conseil après « Garder »", () => {
    const kept = set(t01(), "e1", ["QCM"], true);
    expect(methodAdvice(set(kept, "e1", ["Vrai ou faux"]), "e1")).not.toBeNull();
  });
});

describe("G2-34 modalités d'évaluation : documents", () => {
  it("evaluationSummary : ordre du déroulé, séquence, minuscule sauf sigle, « et » entre plusieurs modalités ; null sans modalité", () => {
    expect(evaluationSummary(t01())).toBeNull();
    let d = set(t01(), "e2", ["Mise en situation observée"]);
    d = set(d, "e1", ["QCM", "Explication orale"]);
    expect(evaluationSummary(d)).toBe("Évaluation des acquis : QCM et explication orale (Analyser), mise en situation observée (Pratiquer).");
  });

  it("programme et dossier concepteur : la modalité figure à côté des critères", () => {
    const d = set(t01(), "e1", ["Étude de cas"]);
    const prog = text(programmeBlocks(d, {}, "programme"));
    expect(prog).toMatch(/Étude de cas ; critères : /);
    const dos = text(dossierBlocks(d, "concepteur", NOW.toISOString()));
    expect(dos).toContain("Évaluation 1\nÉtude de cas | Tri de faits");
  });
});
