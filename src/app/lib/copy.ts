/**
 * Presse-papiers (G2-36) : place le HTML propre et le texte simple d'un même contenu ; le logiciel où l'on colle choisit.
 * Repli sur le texte seul quand le navigateur refuse le HTML. Renvoie ce qui a été copié, ou lève une erreur.
 */
export async function copyRich(html: string, text: string): Promise<"rich" | "text"> {
  const clip = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  if (!clip) throw new Error("ce navigateur ne permet pas la copie automatique");
  if (typeof ClipboardItem !== "undefined" && typeof clip.write === "function") {
    try {
      await clip.write([new ClipboardItem({
        "text/html": new Blob([`<meta charset="utf-8">${html}`], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      })]);
      return "rich";
    } catch { /* repli sur le texte seul */ }
  }
  await clip.writeText(text);
  return "text";
}
