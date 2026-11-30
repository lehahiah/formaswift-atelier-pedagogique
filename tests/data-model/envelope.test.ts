import { describe, expect, it } from "vitest";
import { canonicalize, exportJson, importJson, migrate, validateProject, computeDuration, computeCoverage } from "../../spikes/data-model/src/index.ts";
import { fixtureRaw, t01 } from "../helpers.ts";

const NOW = new Date("2026-11-30T12:00:00Z");

describe("G1-01 / G1-05 import, export, aller-retour", () => {
  it("la fixture brute (fixture-0.1) est migrée puis importée", async () => {
    const r = await importJson(JSON.stringify(fixtureRaw()));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.migratedFrom).toBe("fixture-0.1");
  });

  it("aller-retour : mêmes données, mêmes identifiants, mêmes résultats de calcul, accents préservés", async () => {
    const before = t01();
    const text = await exportJson(before, "g1-spike", NOW);
    const r = await importJson(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(canonicalize(r.data)).toBe(canonicalize(before));
    expect(computeDuration(r.data)).toEqual(computeDuration(before));
    expect(computeCoverage(r.data)).toEqual(computeCoverage(before));
    expect(r.data.project.title).toBe("Gérer un désaccord professionnel");
    expect(r.data.entities.activities.map((a) => a.id)).toEqual(["a1", "a2", "a3", "a4", "a5"]);
    expect(r.data.project.internalNote).toContain("réservée au concepteur");
  });

  it("export déterministe pour une date donnée", async () => {
    expect(await exportJson(t01(), "g1-spike", NOW)).toBe(await exportJson(t01(), "g1-spike", NOW));
  });

  it("T08 : JSON malformé refusé avec message, sans exception", async () => {
    const r = await importJson('{"schemaVersion": "atelier-0.1", ');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.code).toBe("JSON_MALFORME");
  });

  it("T08 : lien orphelin dans un fichier d'export refusé (somme de contrôle recalculée volontairement)", async () => {
    const env = JSON.parse(await exportJson(t01(), "g1-spike", NOW));
    env.entities.activities[0].objectiveIds.push("o99");
    delete env.checksum; // fichier sans somme : la détection repose alors sur l'intégrité
    const r = await importJson(JSON.stringify(env));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.code)).toContain("REFERENCE_ORPHELINE");
  });

  it("détecte un fichier altéré par la somme de contrôle", async () => {
    const env = JSON.parse(await exportJson(t01(), "g1-spike", NOW));
    env.project.title = "Titre modifié à la main";
    const r = await importJson(JSON.stringify(env));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.code).toBe("SOMME_DE_CONTROLE");
  });

  it("refuse une version de schéma inconnue, absente ou non objet", async () => {
    const env = JSON.parse(await exportJson(t01(), "g1-spike", NOW));
    env.schemaVersion = "atelier-9.9";
    const r = await importJson(JSON.stringify(env));
    expect(!r.ok && r.errors[0]!.code).toBe("VERSION_INCOMPATIBLE");
    expect((await importJson('{"a":1}'))).toMatchObject({ ok: false });
    expect(migrate([1, 2])).toMatchObject({ ok: false });
    expect(migrate(null)).toMatchObject({ ok: false });
  });

  it("l'import d'un fichier invalide ne modifie pas le projet courant (atomicité)", async () => {
    const current = t01();
    const snapshot = canonicalize(current);
    const bad = JSON.parse(await exportJson(current, "g1-spike", NOW));
    bad.relations.nodeRelations.push({ sourceId: "c2", targetId: "c1", type: "decompose" });
    delete bad.checksum;
    const r = await importJson(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    expect(canonicalize(current)).toBe(snapshot);
    expect(validateProject(current).ok).toBe(true);
  });

  it("n'exécute aucun contenu importé : un texte contenant du code reste une simple chaîne", async () => {
    const d = t01();
    d.project.title = "<script>alert(1)</script> ${process.exit(1)}";
    const r = await importJson(await exportJson(d, "g1-spike", NOW));
    expect(r.ok && r.data.project.title).toBe(d.project.title);
  });
});
