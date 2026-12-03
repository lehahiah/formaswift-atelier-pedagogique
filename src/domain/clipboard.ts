/**
 * Copier un document, ou une seule partie, vers Word, Google Docs ou un champ simple (G2-36, DEC-G2-028).
 * Deux versions du même contenu : un HTML propre (vrais titres, listes et tableaux, sans largeur fixe ni couleur de l'écran)
 * pour les traitements de texte, et un texte simple (puces « - », tableaux en colonnes séparées par des tabulations) pour le reste.
 * Une mention absente est écrite « [À compléter : …] ». Le document entier garde son pied (mention de copyright) ; une partie seule non.
 * Domaine pur, hors du noyau `index.ts` : chargé par l'interface qui copie.
 */
import { blocksGaps, type Block, type Inline } from "./programme.ts";

export interface CopyPart { title: string; blocks: Block[] }

/** Parties du document : chaque intertitre et ce qui le suit, jusqu'au suivant (sans le pied du document). */
export function documentParts(blocks: Block[]): CopyPart[] {
  const parts: CopyPart[] = [];
  for (const b of blocks) {
    if (b.t === "h") parts.push({ title: b.text, blocks: [b] });
    else if (b.t !== "foot" && parts.length) parts.at(-1)!.blocks.push(b);
  }
  return parts;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const gapText = (label: string) => `[À compléter : ${label}]`;

function inlineHtml(xs: Inline[]): string {
  return xs.map((x) => {
    if (x.t === "text") return x.bold ? `<strong>${esc(x.text)}</strong>` : esc(x.text);
    if (x.t === "gap") return esc(gapText(x.label));
    if (x.t === "tag") return ` (${esc(x.text)})`;
    return "<br>";
  }).join("");
}
function inlinePlain(xs: Inline[]): string {
  return xs.map((x) => (x.t === "text" ? x.text : x.t === "gap" ? gapText(x.label) : x.t === "tag" ? ` (${x.text})` : "\n")).join("");
}

const CELL = 'style="border:1px solid #999;padding:4px 6px;vertical-align:top;text-align:left"';

/** HTML propre pour un traitement de texte. Titre du document en titre 1, intertitres en titre 2. */
export function blocksToHtml(blocks: Block[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    switch (b.t) {
      case "kicker": out.push(`<p><em>${esc(b.text)}</em></p>`); break;
      case "title": out.push(`<h1>${esc(b.text)}</h1>`); break;
      case "h": out.push(`<h2>${esc(b.text)}</h2>`); break;
      case "p": out.push(`<p>${inlineHtml(b.inline)}</p>`); break;
      case "ul": {
        // listes imbriquées selon la profondeur
        let depth = -1;
        for (const it of b.items) {
          while (depth < it.depth) { out.push("<ul>"); depth++; }
          while (depth > it.depth) { out.push("</ul>"); depth--; }
          out.push(`<li>${inlineHtml(it.inline)}</li>`);
        }
        while (depth >= 0) { out.push("</ul>"); depth--; }
        break;
      }
      case "table":
        out.push(`<table style="border-collapse:collapse;width:100%"><thead><tr>${b.headers.map((h) => `<th ${CELL}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td ${CELL}>${inlineHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
        break;
      case "map": out.push(`<p>${esc(b.alt)}</p>`); break; // la carte reste dans le Word et le PDF ; ici, sa version textuelle
      case "foot": out.push(`<p><small>${esc(b.text)}</small></p>`); break;
    }
  }
  return out.join("\n");
}

/** Texte simple : une ligne par paragraphe, puces « - » (indentées selon la profondeur), tableaux séparés par des tabulations. */
export function blocksToText(blocks: Block[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    switch (b.t) {
      case "kicker": case "title": case "h": case "foot": out.push(b.text); break;
      case "p": out.push(inlinePlain(b.inline)); break;
      case "ul": out.push(b.items.map((it) => `${"  ".repeat(it.depth)}- ${inlinePlain(it.inline).replace(/\n/g, " ")}`).join("\n")); break;
      case "table": out.push([b.headers.join("\t"), ...b.rows.map((r) => r.map((c) => inlinePlain(c).replace(/\s*\n\s*/g, " ; ")).join("\t"))].join("\n")); break;
      case "map": out.push(b.alt); break;
    }
  }
  return out.join("\n\n");
}

/** Ce qui sera copié : les deux versions et le nombre de mentions encore à compléter. */
export function copyPayload(blocks: Block[]): { html: string; text: string; gaps: number } {
  return { html: blocksToHtml(blocks), text: blocksToText(blocks), gaps: blocksGaps(blocks).length };
}
