import { programmeBlocks, type DocKind, type Organization, type ProjectData } from "../../domain";
import { downloadBlob, safeFilename } from "./home";

const MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const bytes = async (url: string): Promise<Uint8Array | undefined> => {
  try { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : undefined; } catch { return undefined; }
};

/**
 * Produit le fichier Word du programme ou du syllabus et le télécharge. La bibliothèque de document est chargée à la demande (chunk séparé).
 * Polices Manrope et logo : repris de l'application ; s'ils manquent, le document se produit quand même (police de repli).
 */
export async function exportProgrammeWord(data: ProjectData, org: Organization, kind: DocKind, draft: boolean): Promise<string> {
  const [{ buildProgrammeDocx }, regular, bold, logo, cover] = await Promise.all([
    import("../../exports/programmeDocx"), bytes("/fonts/Manrope-Regular.ttf"), bytes("/fonts/Manrope-Bold.ttf"), bytes("/logo-formaswift.png"), bytes("/charte/a4_couverture_pedagogie_fond.png"),
  ]);
  const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).toUpperCase();
  const updated = data.project.offer?.updatedOn;
  const coverMeta = [`${updated ? `MIS À JOUR LE ${new Date(updated).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).toUpperCase()}` : date}${draft ? "  |  BROUILLON" : ""}`, ...(data.project.audience ? [`Public : ${data.project.audience}`] : [])];
  const out = await buildProgrammeDocx(programmeBlocks(data, org, kind), {
    kind, title: data.project.title, draft, coverMeta, ...(logo ? { logo } : {}), ...(cover ? { cover } : {}), ...(regular && bold ? { fonts: { regular, bold } } : {}),
  });
  const name = safeFilename(`${data.project.title} ${kind === "programme" ? "programme" : "syllabus"}${draft ? " brouillon" : ""}`, "docx");
  downloadBlob(new Blob([out as BlobPart], { type: MIME }), name);
  return name;
}
