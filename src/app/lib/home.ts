import { exportReminder } from "../../storage/store";

/** Télécharge des octets comme fichier (navigateur). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Télécharge un texte comme fichier (navigateur). */
export function downloadText(text: string, filename: string, type = "application/json"): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Nom de fichier sûr : accents retirés, caractères restreints à lettres, chiffres, espace, tiret et tiret bas.
 * Constaté dans Chromium sans interface (v158) : un nom accentué donne « download » ; cause non établie, donc on évite.
 * Seul le NOM de fichier est simplifié : le contenu exporté garde ses accents.
 */
export function safeFilename(title: string, ext: string): string {
  const base = title.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^A-Za-z0-9 _-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "projet";
  return `${base}.${ext}`;
}

const key = (id: string) => `fs-atelier-export:${id}`;
interface ExportInfo { lastExportAt: string | null; savesSinceExport: number }

/** Suivi de la dernière sauvegarde externe (préférence par navigateur : l'absence de stockage ne casse rien). */
export function readExportInfo(id: string): ExportInfo {
  try {
    const raw = localStorage.getItem(key(id));
    if (raw) return JSON.parse(raw) as ExportInfo;
  } catch { /* stockage indisponible */ }
  return { lastExportAt: null, savesSinceExport: 0 };
}
function writeExportInfo(id: string, info: ExportInfo): void {
  try { localStorage.setItem(key(id), JSON.stringify(info)); } catch { /* ignoré */ }
}
export const noteSaveSafe = (id: string) => { const i = readExportInfo(id); writeExportInfo(id, { ...i, savesSinceExport: i.savesSinceExport + 1 }); };
export const noteExport = (id: string) => writeExportInfo(id, { lastExportAt: new Date().toISOString(), savesSinceExport: 0 });
/** Rappel d'export : jamais dès la première sauvegarde (la page explique déjà le risque en permanence), à partir de 3 enregistrements sans export, puis selon l'ancienneté. */
export const reminderFor = (id: string): string | null => {
  const i = readExportInfo(id);
  if (i.lastExportAt === null && i.savesSinceExport < 3) return null;
  return exportReminder(i.lastExportAt, i.savesSinceExport);
};

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export const formatDate = (iso: string): string => {
  try { return new Date(iso).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }); } catch { return iso; }
};
