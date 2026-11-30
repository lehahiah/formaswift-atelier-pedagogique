/** Utilitaires de test navigateur : bundle esbuild, serveur statique local, Chromium préinstallé (Playwright global). */
import { createServer, type Server } from "node:http";
import { mkdirSync, readFileSync, existsSync, copyFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { build } from "esbuild";

import * as playwright from "playwright";
export { playwright };
export const ROOT = resolve(new URL("..", import.meta.url).pathname);
const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css" };

export async function bundleWeb(entry: string, outDir: string, extraFiles: [string, string][] = []): Promise<string> {
  const out = resolve(ROOT, ".cache", outDir);
  mkdirSync(out, { recursive: true });
  await build({ entryPoints: [resolve(ROOT, entry)], bundle: true, format: "esm", outfile: join(out, "app.js"), target: "es2022", platform: "browser", logLevel: "silent" });
  copyFileSync(resolve(ROOT, entry, "..", "index.html"), join(out, "index.html"));
  for (const [src, name] of extraFiles) copyFileSync(resolve(ROOT, src), join(out, name));
  return out;
}

export function serve(dir: string): Promise<{ url: string; server: Server }> {
  return new Promise((ok) => {
    const server = createServer((req, res) => {
      const p = join(dir, (req.url ?? "/").split("?")[0]!.replace(/^\/$/, "/index.html"));
      if (!p.startsWith(dir) || !existsSync(p)) { res.writeHead(404).end("not found"); return; }
      res.writeHead(200, { "content-type": MIME[extname(p)] ?? "application/octet-stream" }).end(readFileSync(p));
    }).listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${(server.address() as any).port}`, server }));
  });
}
