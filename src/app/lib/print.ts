import { establishedByText, type Organization } from "../../domain";

/**
 * Rappelle « Établi par … » en haut de chaque page imprimée (marge haute de @page), pour qu'aucun PDF ne soit pris pour un document FormaSwift.
 * Renvoie la fonction qui retire cet en-tête après l'impression.
 */
export function printEstablishedBy(org: Organization): () => void {
  const text = establishedByText(org);
  if (!text) return () => {};
  const css = text.replace(/[\\"]/g, "\\$&").replace(/\s+/g, " ");
  const el = document.createElement("style");
  el.textContent = `@page { @top-center { content: "Établi par ${css}"; font-size: 8pt; color: #5F6F77; } }`;
  document.head.appendChild(el);
  return () => el.remove();
}
