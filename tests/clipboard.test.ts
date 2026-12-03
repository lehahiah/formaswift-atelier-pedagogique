import { describe, expect, it } from "vitest";
import { COPYRIGHT, documentBlocks, type Block } from "../src/domain/index.ts";
import { blocksToHtml, blocksToText, copyPayload, documentParts } from "../src/domain/clipboard.ts";
import { t01 } from "./helpers.ts";

const NOW = "2026-12-03T10:00:00.000Z";

describe("G2-36 copier un document vers Word, Google Docs ou un champ simple", () => {
  it("parties : un intertitre et ce qui le suit, jamais le pied du document", () => {
    const parts = documentParts(documentBlocks(t01(), {}, "programme"));
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.map((p) => p.title)).toContain("Objectifs");
    for (const p of parts) { expect(p.blocks[0]).toEqual({ t: "h", text: p.title }); expect(p.blocks.some((b) => b.t === "foot")).toBe(false); }
  });

  it("HTML propre : vrais titres, listes, tableaux bordés ; ni classe, ni largeur fixe, ni couleur de l'écran ; texte échappé", () => {
    const html = blocksToHtml(documentBlocks(t01(), {}, "syllabus"));
    expect(html).toMatch(/<h1>/); expect(html).toMatch(/<h2>Objectifs et niveau visé<\/h2>/); expect(html).toMatch(/<ul>\s*<li>/); expect(html).toMatch(/<table/);
    expect(html).not.toMatch(/class=|width:\s*\d+px|#F497AB|#FBDDE0|#007A6E/i);
    expect(blocksToHtml([{ t: "p", inline: [{ t: "text", text: "a < b & \"c\"" }] }])).toBe("<p>a &lt; b &amp; &quot;c&quot;</p>");
  });

  it("listes imbriquées selon la profondeur, en HTML comme en texte", () => {
    const b: Block[] = [{ t: "ul", items: [{ depth: 0, inline: [{ t: "text", text: "A" }] }, { depth: 1, inline: [{ t: "text", text: "a1" }] }, { depth: 0, inline: [{ t: "text", text: "B" }] }] }];
    expect(blocksToHtml(b).replace(/\n/g, "")).toBe("<ul><li>A</li><ul><li>a1</li></ul><li>B</li></ul>");
    expect(blocksToText(b)).toBe("- A\n  - a1\n- B");
  });

  it("texte simple : puces « - », tableau en colonnes séparées par des tabulations, retours à la ligne d'une cellule en « ; »", () => {
    const b: Block[] = [{ t: "h", text: "Évaluations" }, { t: "table", headers: ["Évaluation", "Critères"], rows: [[[{ t: "text", text: "Évaluation 1" }], [{ t: "text", text: "C1" }, { t: "br" }, { t: "text", text: "C2" }]]] }];
    expect(blocksToText(b)).toBe("Évaluations\n\nÉvaluation\tCritères\nÉvaluation 1\tC1 ; C2");
  });

  it("une mention absente est écrite entre crochets et comptée", () => {
    const p = copyPayload(documentBlocks(t01(), {}, "programme"));
    expect(p.gaps).toBeGreaterThan(0);
    expect(p.text).toContain("[À compléter : ");
    expect(p.html).toContain("[À compléter : ");
    const one = copyPayload([{ t: "p", inline: [{ t: "gap", field: "offer.price", label: "tarif" }] }]);
    expect(one).toEqual({ html: "<p>[À compléter : tarif]</p>", text: "[À compléter : tarif]", gaps: 1 });
  });

  it("document entier : garde son pied (copyright) ; une partie seule : non", () => {
    const all = documentBlocks(t01(), {}, "programme");
    expect(copyPayload(all).text.trim().endsWith(COPYRIGHT)).toBe(true);
    const obj = documentParts(all).find((p) => p.title === "Objectifs")!;
    const part = copyPayload(obj.blocks);
    expect(part.text).not.toContain(COPYRIGHT);
    expect(part.text.split("\n")[0]).toBe("Objectifs");
    expect(part.text).toContain("- Distinguer faits et interprétations");
  });

  it("dossier de conception : la carte devient sa version textuelle, aucune image n'est copiée", () => {
    const bs = documentBlocks(t01(), {}, "concepteur", NOW);
    const html = blocksToHtml(bs);
    expect(html).not.toMatch(/<svg/);
    const map = bs.find((b): b is Extract<Block, { t: "map" }> => b.t === "map");
    if (map) expect(html).toContain(map.alt.slice(0, 20).replace(/&/g, "&amp;"));
  });
});
