import type { Organization } from "../domain/index.ts";

/**
 * Informations de l'organisme (contacts, accessibilité, règlement intérieur), saisies une seule fois et utilisées par tous les projets.
 * Stockées dans ce navigateur (localStorage) : elles ne sont PAS dans le fichier JSON d'un projet ; elles sont reprises dans les documents produits.
 */
const KEY = "atelier-organisme-v1";
const FIELDS = ["name", "author", "contact", "handicap", "rules"] as const;

export function loadOrganization(): Organization {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const o = JSON.parse(raw) as Record<string, unknown>;
    const out: Organization = {};
    for (const k of FIELDS) if (typeof o[k] === "string") out[k] = o[k] as string;
    return out;
  } catch { return {}; } // stockage indisponible ou contenu altéré : on repart d'une fiche vide, sans rien casser
}

export function saveOrganization(org: Organization): boolean {
  try { window.localStorage.setItem(KEY, JSON.stringify(org)); return true; } catch { return false; }
}
