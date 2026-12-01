/**
 * Sauvegarde locale IndexedDB (spike G1-05). Aucune dépendance, aucun service distant.
 * Principes : écriture transactionnelle, révision précédente conservée, vérification à la lecture
 * (version, somme de contrôle, relations), jamais d'écrasement par un import invalide.
 */
import { exportJson, importJson, type Issue, type ProjectData } from "../domain/index.ts";

const DB = "formaswift-atelier";
const STORE = "projects";
const DB_VERSION = 1;

export interface Revision { text: string; savedAt: string }
export interface StoredRecord { id: string; current: Revision; previous?: Revision; revisions: number }

export type SaveResult = { ok: true; revisions: number } | { ok: false; code: "STOCKAGE_INDISPONIBLE" | "STOCKAGE_ERREUR" | "PROJET_INVALIDE"; message: string; errors?: Issue[] };
export type LoadResult =
  | { ok: true; data: ProjectData; warnings: Issue[]; recoveredFromPrevious: boolean; savedAt: string }
  | { ok: false; errors: Issue[]; recordKept: boolean };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(DB, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("ouverture bloquée"));
  });
}

const tx = <T>(db: IDBDatabase, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error("transaction annulée"));
  });

/** Sauvegarde : valide d'abord, puis écrit en une seule transaction (courant → précédent). Toute erreur laisse l'ancien état intact. */
export async function saveProject(data: ProjectData, now = new Date()): Promise<SaveResult> {
  const text = await exportJson(data, "g1-spike", now);
  const check = await importJson(text);
  if (!check.ok) return { ok: false, code: "PROJET_INVALIDE", message: "Le projet est invalide : sauvegarde refusée.", errors: check.errors };
  let db: IDBDatabase;
  try { db = await openDb(); } catch (e) { return { ok: false, code: "STOCKAGE_INDISPONIBLE", message: `Stockage local indisponible : ${(e as Error).message}` }; }
  try {
    const id = data.project.id;
    const existing = (await tx<StoredRecord | undefined>(db, "readonly", (s) => s.get(id))) as StoredRecord | undefined;
    const rec: StoredRecord = { id, current: { text, savedAt: now.toISOString() }, previous: existing?.current, revisions: (existing?.revisions ?? 0) + 1 };
    await tx(db, "readwrite", (s) => s.put(rec));
    return { ok: true, revisions: rec.revisions };
  } catch (e) {
    return { ok: false, code: "STOCKAGE_ERREUR", message: `Écriture impossible, l'état précédent est conservé : ${(e as Error).name}` };
  } finally {
    db.close();
  }
}

/** Lecture vérifiée. Si la révision courante est altérée, bascule sur la précédente SANS rien supprimer. */
export async function loadProject(id: string): Promise<LoadResult> {
  let db: IDBDatabase;
  try { db = await openDb(); } catch (e) { return { ok: false, recordKept: true, errors: [{ code: "STOCKAGE_INDISPONIBLE", severity: "error", message: (e as Error).message }] }; }
  try {
    const rec = (await tx<StoredRecord | undefined>(db, "readonly", (s) => s.get(id))) as StoredRecord | undefined;
    if (!rec) return { ok: false, recordKept: false, errors: [{ code: "PROJET_ABSENT", severity: "error", message: `Aucun projet « ${id} » en local.` }] };
    const cur = await importJson(rec.current.text);
    if (cur.ok) return { ok: true, data: cur.data, warnings: cur.warnings, recoveredFromPrevious: false, savedAt: rec.current.savedAt };
    if (rec.previous) {
      const prev = await importJson(rec.previous.text);
      if (prev.ok) return { ok: true, data: prev.data, warnings: [{ code: "REVISION_PRECEDENTE", severity: "warning", message: "La dernière sauvegarde est altérée : la révision précédente a été restaurée. Le fichier altéré est conservé." }, ...prev.warnings], recoveredFromPrevious: true, savedAt: rec.previous.savedAt };
    }
    return { ok: false, recordKept: true, errors: cur.errors };
  } finally {
    db.close();
  }
}

export async function listProjects(): Promise<{ id: string; savedAt: string; revisions: number }[]> {
  const db = await openDb();
  try {
    const all = (await tx<StoredRecord[]>(db, "readonly", (s) => s.getAll())) as StoredRecord[];
    return all.map((r) => ({ id: r.id, savedAt: r.current.savedAt, revisions: r.revisions }));
  } finally { db.close(); }
}

/** Titres des projets les plus récents, pour la barre latérale : lecture légère, sans contrôle complet (affichage seulement ; l'ouverture d'un projet, elle, vérifie tout). */
export async function listRecentTitles(limit = 5): Promise<{ id: string; title: string; savedAt: string }[]> {
  const db = await openDb();
  try {
    const all = (await tx<StoredRecord[]>(db, "readonly", (s) => s.getAll())) as StoredRecord[];
    return all
      .sort((a, b) => b.current.savedAt.localeCompare(a.current.savedAt))
      .slice(0, limit)
      .flatMap((r) => {
        try { const t = (JSON.parse(r.current.text) as { project?: { title?: unknown } }).project?.title; return typeof t === "string" && t ? [{ id: r.id, title: t, savedAt: r.current.savedAt }] : []; } catch { return []; }
      });
  } finally { db.close(); }
}

/** Import JSON atomique : n'écrit rien si le fichier est invalide ; ne remplace un projet existant que sur demande explicite. */
export async function importIntoStore(text: string, opts: { replace?: boolean } = {}): Promise<{ ok: true; id: string; replaced: boolean; warnings: Issue[] } | { ok: false; errors: Issue[] }> {
  const r = await importJson(text);
  if (!r.ok) return { ok: false, errors: r.errors };
  const id = r.data.project.id;
  const db = await openDb();
  try {
    const exists = !!(await tx(db, "readonly", (s) => s.get(id)));
    if (exists && !opts.replace) return { ok: false, errors: [{ code: "PROJET_EXISTANT", severity: "error", message: `Le projet « ${id} » existe déjà : confirmation de remplacement requise.` }] };
  } finally { db.close(); }
  const s = await saveProject(r.data);
  if (!s.ok) return { ok: false, errors: [{ code: s.code, severity: "error", message: s.message }] };
  return { ok: true, id, replaced: opts.replace === true, warnings: r.warnings };
}


/**
 * Suppression annulable (T14) : renvoie l'enregistrement complet (révisions comprises) pour que l'appelant puisse le restaurer.
 * Rien n'est supprimé en cascade : un projet n'a pas de dépendant en dehors de lui-même.
 */
export async function deleteProject(id: string): Promise<StoredRecord | undefined> {
  const db = await openDb();
  try {
    const rec = (await tx<StoredRecord | undefined>(db, "readonly", (s) => s.get(id))) as StoredRecord | undefined;
    if (!rec) return undefined;
    await tx(db, "readwrite", (s) => s.delete(id));
    return rec;
  } finally {
    db.close();
  }
}

/** Restaure un enregistrement supprimé ; refuse d'écraser un projet de même identifiant créé entre-temps. */
export async function restoreRecord(rec: StoredRecord): Promise<{ ok: true } | { ok: false; message: string }> {
  const db = await openDb();
  try {
    const existing = await tx(db, "readonly", (s) => s.get(rec.id));
    if (existing) return { ok: false, message: "Un projet portant le même identifiant existe déjà : restauration refusée." };
    await tx(db, "readwrite", (s) => s.put(rec));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: `Restauration impossible : ${(e as Error).name}` };
  } finally {
    db.close();
  }
}

/** Demande au navigateur de ne pas effacer les données de ce site (réponse non garantie ; l'export JSON reste la vraie protection). */
export async function requestPersistence(): Promise<boolean | null> {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : null; } catch { return null; }
}

/** Utilitaires de test uniquement : écriture brute, sans validation. */
export async function __rawPut(rec: StoredRecord): Promise<void> {
  const db = await openDb();
  try { await tx(db, "readwrite", (s) => s.put(rec)); } finally { db.close(); }
}
export async function __rawGet(id: string): Promise<StoredRecord | undefined> {
  const db = await openDb();
  try { return (await tx<StoredRecord | undefined>(db, "readonly", (s) => s.get(id))) as StoredRecord | undefined; } finally { db.close(); }
}

/** Rappel d'export JSON : le stockage navigateur peut être effacé (K03). */
export function exportReminder(lastExportAt: string | null, savesSinceExport: number, now = new Date()): string | null {
  if (lastExportAt === null) return savesSinceExport > 0 ? "Aucune sauvegarde externe : exportez votre projet en JSON." : null;
  const days = (now.getTime() - new Date(lastExportAt).getTime()) / 86400000;
  return days > 7 || savesSinceExport >= 20 ? "Votre dernière sauvegarde externe est ancienne : exportez votre projet en JSON." : null;
}

export async function storageInfo(): Promise<{ persisted: boolean | null; quotaBytes: number | null; usageBytes: number | null }> {
  const s = navigator.storage;
  const persisted = s?.persisted ? await s.persisted() : null;
  const est = s?.estimate ? await s.estimate() : undefined;
  return { persisted, quotaBytes: est?.quota ?? null, usageBytes: est?.usage ?? null };
}
