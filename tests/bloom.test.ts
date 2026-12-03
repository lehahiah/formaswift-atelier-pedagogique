import { describe, expect, it } from "vitest";
import { BLOOM_STEPS, adviseObjective, bloomLevelOf, composeObjective, findVerb, isObservableVerb, splitObjective } from "../src/domain/index.ts";
import { BLOOM_LEVELS, verbGuide } from "../src/domain/bloomGuide.ts";

describe("G2-24 taxonomie de Bloom : données et règles", () => {
  it("six marches numérotées de 1 à 6, chacune avec des verbes, une définition, une preuve observable et une hésitation", () => {
    expect(BLOOM_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(BLOOM_LEVELS.map((l) => l.name)).toEqual(["Se souvenir", "Comprendre", "Appliquer", "Analyser", "Évaluer", "Créer"]);
    for (const l of BLOOM_LEVELS) {
      expect(l.verbs.length).toBeGreaterThanOrEqual(6);
      for (const t of [l.definition, l.ask, l.proof, l.pick, l.hesitation]) expect(t.trim().length).toBeGreaterThan(10);
      for (const v of l.verbs) { expect(v.gloss.length).toBeGreaterThan(10); expect(v.example.length).toBeGreaterThan(10); }
    }
  });

  it("un verbe n'est dans qu'une seule marche, et aucun verbe de la liste n'est un verbe non observable", () => {
    const all = BLOOM_LEVELS.flatMap((l) => l.verbs.map((v) => v.verb));
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((v) => !isObservableVerb(v))).toEqual([]);
  });

  it("findVerb retrouve la marche, sans tenir compte de la casse", () => {
    expect(findVerb("Distinguer")).toMatchObject({ verb: "distinguer", level: 4 });
    expect(findVerb("concevoir")?.level).toBe(6);
    expect(findVerb("négocier")).toBeNull();
  });

  it("verbes non observables : refusés, y compris en début d'expression ; verbe vide refusé", () => {
    for (const v of ["comprendre", "Connaître", "savoir", "maîtriser", "être sensibilisé à"]) expect(isObservableVerb(v), v).toBe(false);
    expect(isObservableVerb("")).toBe(false);
    expect(isObservableVerb("rédiger")).toBe(true);
    expect(isObservableVerb("négocier")).toBe(true); // hors liste mais observable
  });

  it("splitObjective : verbe d'ouverture et complément, y compris « mettre en œuvre »", () => {
    expect(splitObjective("Identifier les faits d'un désaccord")).toEqual({ verb: "identifier", rest: "les faits d'un désaccord" });
    expect(splitObjective("Mettre en œuvre l'accueil d'un nouvel arrivant")).toEqual({ verb: "mettre en œuvre", rest: "l'accueil d'un nouvel arrivant" });
    expect(splitObjective("Négocier un délai")).toEqual({ verb: "négocier", rest: "un délai" });
    expect(splitObjective("Rédiger")).toEqual({ verb: "rédiger", rest: "" });
  });

  it("bloomLevelOf : marche d'un objectif d'après son verbe, null si inconnu", () => {
    expect(bloomLevelOf("Distinguer faits et interprétations")?.level).toBe(4);
    expect(bloomLevelOf("Reformuler un désaccord sans jugement")?.level).toBe(2);
    expect(bloomLevelOf("Proposer une action de suivi vérifiable")?.level).toBe(6);
    expect(bloomLevelOf("Négocier un délai")).toBeNull();
    expect(bloomLevelOf("")).toBeNull();
  });

  it("composeObjective : majuscule, complément, sans espace parasite", () => {
    expect(composeObjective("distinguer", " les faits des opinions ")).toBe("Distinguer les faits des opinions");
    expect(composeObjective("rédiger", "")).toBe("Rédiger");
    expect(composeObjective("mettre en œuvre", "la procédure")).toBe("Mettre en œuvre la procédure");
  });

  it("cohérence avec les suggestions existantes : un verbe de la liste ne déclenche jamais « verbe vague »", () => {
    for (const l of BLOOM_LEVELS) for (const v of l.verbs) {
      const codes = adviseObjective(composeObjective(v.verb, "les faits d'un désaccord professionnel")).map((a) => a.code);
      expect(codes, v.verb).not.toContain("OBJECTIF_VAGUE");
    }
  });
});

describe("G2-35 noyau allégé : marches et verbes dans le noyau, textes d'aide à part", () => {
  it("les marches de l'aide reprennent exactement celles du noyau, et chaque verbe y a son sens et son exemple", () => {
    expect(BLOOM_LEVELS.map((l) => [l.level, l.name, l.verbs.map((v) => v.verb)])).toEqual(BLOOM_STEPS.map((s) => [s.level, s.name, [...s.verbs]]));
    expect(verbGuide("Distinguer")).toMatchObject({ verb: "distinguer", level: 4 });
    expect(verbGuide("distinguer")!.gloss.length).toBeGreaterThan(10);
    expect(verbGuide("négocier")).toBeNull();
  });
});

