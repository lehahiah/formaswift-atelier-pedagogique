import { readFileSync } from "node:fs";

/** Logo horizontal couleur (PNG transparent 2400 x 400), fichier officiel fourni par FormaSwift. Lecture côté Node. */
export const logoHorizontal = (): Uint8Array => new Uint8Array(readFileSync(new URL("../../assets/charte/logos/logo_horizontal_transparent_2400px.png", import.meta.url)));

/** Fond officiel de couverture A4 « pédagogie » (logo, barre et cercles roses, copyright), 2480 x 3508. */
export const coverBackground = (): Uint8Array => new Uint8Array(readFileSync(new URL("../../assets/charte/modeles/a4_couverture_pedagogie_fond.png", import.meta.url)));
