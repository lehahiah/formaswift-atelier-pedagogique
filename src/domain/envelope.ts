import { EnvelopeSchema, ProjectDataSchema, SCHEMA_VERSION, type Envelope, type ProjectData } from "./schema.ts";
import { err, type Issue } from "./issues.ts";
import { migrate } from "./migrate.ts";
import { validateProject, type ValidationResult } from "./validate.ts";

/** JSON canonique : clés triées récursivement, pour une somme de contrôle stable. */
export function canonicalize(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalize(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** SHA-256 hexadécimal via Web Crypto (identique côté Node 22 et navigateur). */
export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function contentChecksum(d: ProjectData): Promise<string> {
  return sha256Hex(canonicalize({ project: d.project, entities: d.entities, relations: d.relations }));
}

/** Construit l'enveloppe d'export JSON d'un projet valide. */
export async function buildEnvelope(d: ProjectData, appVersion = "g1-spike", now = new Date()): Promise<Envelope> {
  return {
    schemaVersion: SCHEMA_VERSION,
    appVersion,
    exportedAt: now.toISOString(),
    project: d.project,
    entities: d.entities,
    relations: d.relations,
    provenance: { source: "atelier" },
    checksum: await contentChecksum(d),
  };
}

export async function exportJson(d: ProjectData, appVersion?: string, now?: Date): Promise<string> {
  return JSON.stringify(await buildEnvelope(d, appVersion, now), null, 2);
}

export type ImportResult =
  | { ok: true; data: ProjectData; warnings: Issue[]; migratedFrom?: string }
  | { ok: false; errors: Issue[] };

/**
 * Import ATOMIQUE : analyse, version, structure, somme de contrôle, relations, graphes.
 * Retourne soit un projet entièrement valide, soit des erreurs ; ne modifie jamais l'état existant.
 */
export async function importJson(text: string): Promise<ImportResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [err("JSON_MALFORME", `JSON illisible : ${(e as Error).message}`)] };
  }
  const m = migrate(raw);
  if (!m.ok) return { ok: false, errors: [m.error] };
  // Un fichier d'une version antérieure est d'abord contrôlé avec sa propre somme de contrôle (calculée sur son contenu d'origine).
  if (m.migrated) {
    const r = raw as Record<string, any>;
    if (typeof r.checksum === "string") {
      const actual = await sha256Hex(canonicalize({ project: r.project, entities: r.entities, relations: r.relations }));
      if (actual !== r.checksum) return { ok: false, errors: [err("SOMME_DE_CONTROLE", "Somme de contrôle invalide : le fichier a été modifié ou est corrompu.")] };
    }
  }
  let v: ValidationResult;
  if (!m.migrated) {
    const env = EnvelopeSchema.safeParse(m.data);
    if (!env.success) {
      return { ok: false, errors: env.error.issues.map((i) => err("STRUCTURE_INVALIDE", i.message, i.path.join("."))) };
    }
    if (env.data.checksum) {
      const actual = await contentChecksum(ProjectDataSchema.parse(env.data));
      if (actual !== env.data.checksum)
        return { ok: false, errors: [err("SOMME_DE_CONTROLE", "Somme de contrôle invalide : le fichier a été modifié ou est corrompu.")] };
    }
    v = validateProject({ project: env.data.project, entities: env.data.entities, relations: env.data.relations });
  } else {
    v = validateProject(m.data);
  }
  if (!v.ok || !v.data) return { ok: false, errors: v.errors };
  return { ok: true, data: v.data, warnings: v.warnings, migratedFrom: m.migrated ? m.from : undefined };
}
