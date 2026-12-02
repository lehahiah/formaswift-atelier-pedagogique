"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { listRecentTitles } from "../../storage/store";
import { burst, TIPS } from "../lib/fx";
import { HelpPanel } from "./HelpPanel";

type Recent = { id: string; title: string; savedAt: string };

/** Coque de l'application : barre latérale (navigation, espaces du projet, récents, conseil), zone centrale, pied de page. */
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [recents, setRecents] = useState<Recent[]>([]);
  const [hash, setHash] = useState("");
  const [help, setHelp] = useState(false);
  // l'aide peut aussi être ouverte depuis l'en-tête d'un projet (événement « fs-help »)
  useEffect(() => { const on = () => setHelp(true); window.addEventListener("fs-help", on); return () => window.removeEventListener("fs-help", on); }, []);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());

  const load = useCallback(async () => {
    try { setRecents(await listRecentTitles(5)); } catch { setRecents([]); }
  }, []);
  useEffect(() => {
    void load();
    const onVis = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); };
  }, [load, path]);
  useEffect(() => {
    const sync = () => setHash(window.location.hash.slice(1));
    sync();
    try { setGone(new Set(JSON.parse(sessionStorage.getItem("fs-tips-gone") ?? "[]") as string[])); } catch { /* stockage indisponible */ }
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const inProject = path.startsWith("/projet");
  const key = inProject ? (hash in TIPS ? hash : "vue") : "accueil";
  const tip = TIPS[key];
  const hide = () => setGone((s) => { const n = new Set([...s, key]); try { sessionStorage.setItem("fs-tips-gone", JSON.stringify([...n])); } catch { /* sans effet */ } return n; });
  const currentId = inProject && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null;

  return (
    <div className="platform">
      <aside className="side" aria-label="Navigation de l'atelier">
        <header role="banner">
          <a className="brand" href="/" aria-label="FormaSwift, accueil de l'atelier">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-formaswift.png" alt="FormaSwift" width={204} height={34} />
          </a>
        </header>
        <nav className="gnav" aria-label="Atelier">
          <a href="/#h-nouveau" className="newlink"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Nouveau projet</a>
          <a href="/" aria-current={!inProject ? "page" : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h14V10" /></svg>Accueil et projets</a>
        </nav>
        <div id="side-slot" />
        {recents.length > 0 && (
          <nav className="recents" aria-label="Projets récents">
            <span className="grp">Récents</span>
            {recents.map((r) => (
              <a key={r.id} href={`/projet/?id=${encodeURIComponent(r.id)}`} aria-current={currentId === r.id ? "page" : undefined}><b>{r.title}</b></a>
            ))}
          </nav>
        )}
        {tip && !gone.has(key) && (
          <aside className="tipcard" aria-label="Conseil">
            <span className="gav" aria-hidden="true">i</span>
            <div className="gb">
              <button type="button" className="gx" aria-label="Fermer le conseil" onClick={hide}>×</button>
              <b>Conseil</b>
              <p>{tip}</p>
              <div className="gact">
                <button type="button" onClick={(e) => burst(e.clientX, e.clientY)}>Utile</button>
                <button type="button" onClick={hide}>Pas utile</button>
              </div>
            </div>
          </aside>
        )}
        <button type="button" className="helpbtn" onClick={() => setHelp(true)}><span aria-hidden="true">?</span> Aide et contact</button>
        <p className="storage">Vos projets restent dans ce navigateur. Téléchargez régulièrement une sauvegarde (espace Export).</p>
      </aside>
      <div className="stage">
        <header className="mobilebar">
          <a className="brand" href="/" aria-label="FormaSwift, accueil de l'atelier">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-formaswift.png" alt="FormaSwift" width={204} height={34} />
          </a>
          <button type="button" className="helpbtn sm" onClick={() => setHelp(true)} aria-label="Aide et contact"><span aria-hidden="true">?</span> Aide</button>
        </header>
        <main id="contenu" tabIndex={-1}>{children}</main>
        <HelpPanel open={help} onClose={() => setHelp(false)} />
        <footer className="site-footer"><div className="in">© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.</div></footer>
      </div>
    </div>
  );
}
