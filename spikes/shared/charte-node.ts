import { readFileSync } from "node:fs";

/** Logo horizontal couleur (PNG transparent 2400 x 400), fichier officiel fourni par FormaSwift. Lecture côté Node. */
export const logoHorizontal = (): Uint8Array => new Uint8Array(readFileSync(new URL("../../assets/charte/logos/logo_horizontal_transparent_2400px.png", import.meta.url)));
