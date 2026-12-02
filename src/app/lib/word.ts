import { documentBlocks, establishedByText, isDossier, DOSSIER_LABEL, type AdaptationInfo, type AnyDocKind, type Organization, type ProjectData } from "../../domain";
import { renderSvg } from "../../domain/mindmap/svg";
import { downloadBlob, safeFilename } from "./home";

const MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const bytes = async (url: string): Promise<Uint8Array | undefined> => {
  try { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : undefined; } catch { return undefined; }
};

const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

/**
 * Carte des compétences en PNG, dessinée dans le navigateur. Une image SVG n'accède pas aux polices de la page :
 * Manrope est donc incorporée au SVG avant le dessin. Renvoie undefined si le navigateur ne sait pas la dessiner (le document garde alors la version textuelle).
 */
export async function mapPng(data: ProjectData, regular?: Uint8Array): Promise<{ png: Uint8Array; width: number; height: number } | undefined> {
  try {
    let svg = renderSvg(data);
    const m = svg.match(/width="(\d+)" height="(\d+)"/);
    if (!m) return undefined;
    const width = Number(m[1]), height = Number(m[2]), scale = 2;
    if (regular) svg = svg.replace(/(<svg[^>]*>)/, `$1<style>@font-face{font-family:Manrope;src:url(data:font/ttf;base64,${b64(regular)})}</style>`);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width * scale; canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.scale(scale, scale); ctx.drawImage(img, 0, 0, width, height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/png"));
    return blob ? { png: new Uint8Array(await blob.arrayBuffer()), width, height } : undefined;
  } catch { return undefined; }
}

/**
 * Produit le fichier Word du programme, du syllabus ou du dossier de conception et le télécharge. La bibliothèque de document est chargée à la demande (chunk séparé).
 * Polices Manrope et logo : repris de l'application ; s'ils manquent, le document se produit quand même (police de repli).
 */
export async function exportProgrammeWord(data: ProjectData, org: Organization, kind: AnyDocKind, draft: boolean, adaptation?: AdaptationInfo): Promise<string> {
  const [{ buildProgrammeDocx }, regular, bold, logo, cover] = await Promise.all([
    import("../../exports/programmeDocx"), bytes("/fonts/Manrope-Regular.ttf"), bytes("/fonts/Manrope-Bold.ttf"), bytes("/logo-formaswift.png"), bytes("/charte/a4_couverture_pedagogie_fond.png"),
  ]);
  const dossier = isDossier(kind);
  const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).toUpperCase();
  const updated = data.project.offer?.updatedOn;
  const dateLine = dossier ? `${DOSSIER_LABEL[kind].toUpperCase()}  |  ${date}` : updated ? `MIS À JOUR LE ${new Date(updated).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).toUpperCase()}` : date;
  const coverMeta = [`${dateLine}${draft ? "  |  BROUILLON" : ""}`, ...(establishedByText(org) ? [`Établi par : ${establishedByText(org)}`] : []), ...(adaptation ? [`Version adaptée : ${adaptation.version}`] : []), ...(data.project.audience ? [`Public : ${data.project.audience}`] : [])];
  const map = dossier ? await mapPng(data, regular) : undefined;
  const out = await buildProgrammeDocx(documentBlocks(data, org, kind, undefined, adaptation), {
    kind, title: data.project.title, draft, coverMeta, ...(establishedByText(org) ? { establishedBy: establishedByText(org) } : {}), ...(map ? { map } : {}), ...(logo ? { logo } : {}), ...(cover ? { cover } : {}), ...(regular && bold ? { fonts: { regular, bold } } : {}),
  });
  const name = safeFilename(`${data.project.title}${adaptation ? ` ${adaptation.version}` : ""} ${dossier ? `dossier de conception ${kind}` : kind === "programme" ? "programme" : "syllabus"}${draft ? " brouillon" : ""}`, "docx");
  downloadBlob(new Blob([out as BlobPart], { type: MIME }), name);
  return name;
}
