import { renderToBuffer } from "@react-pdf/renderer";
import type { Snapshot } from "../../src/domain/index.ts";
import { reactPdfDocument } from "./reactpdf.ts";

export async function buildPdfReact(s: Snapshot, map: { png: Uint8Array; cover?: Uint8Array }): Promise<Buffer> {
  return renderToBuffer(reactPdfDocument(s, map) as any);
}
