"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { addObjective, duplicateProject, exportJson, summarizeProject, validateProject, type ProjectData } from "../../domain";
import { loadProject, saveProject } from "../../storage/store";
import { MindMapEditor } from "../components/MindMapEditor";
import { ObjectivesEditor } from "../components/ObjectivesEditor";
import { downloadText, formatDate, noteExport, noteSaveSafe, reminderFor, safeFilename } from "../lib/home";

const HISTORY_LIMIT = 100;

function Project() {
  const id = useSearchParams().get("id");
  const [state, setState] = useState<"loading" | "missing" | { savedAt: string; recovered: boolean }>("loading");
  const [live, setLive] = useState<ProjectData | null>(null);
  const [title, setTitle] = useState("");
  const [need, setNeed] = useState("");
  const [audience, setAudience] = useState("");
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState("");
  const [reminder, setReminder] = useState<string | null>(null);
  const [histVersion, setHistVersion] = useState(0);
  const [focusObjective, setFocusObjective] = useState<string | null>(null);
  const dataRef = useRef<ProjectData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const history = useRef<ProjectData[]>([]);
  const future = useRef<ProjectData[]>([]);

  const persist = useCallback((next: ProjectData) => {
    saving.current = saving.current.then(async () => {
      const r = await saveProject(next);
      if (!r.ok) { setProblem(r.code === "PROJET_INVALIDE" ? "Les modifications ne respectent pas les règles du projet : elles n'ont pas été enregistrées." : r.message); setStatus(""); return; }
      noteSaveSafe(next.project.id);
      setProblem(""); setStatus(`Enregistré à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
      setReminder(reminderFor(next.project.id));
    });
  }, []);

  /** Enregistrement différé pour les modifications de la carte : une rafale d'opérations donne une seule sauvegarde. */
  const schedulePersist = useCallback(() => {
    setStatus("Modification en cours");
    if (mapTimer.current) clearTimeout(mapTimer.current);
    mapTimer.current = setTimeout(() => { mapTimer.current = null; if (dataRef.current) persist(dataRef.current); }, 600);
  }, [persist]);
  const flush = useCallback(() => {
    if (mapTimer.current) { clearTimeout(mapTimer.current); mapTimer.current = null; if (dataRef.current) persist(dataRef.current); }
  }, [persist]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!id) { setState("missing"); return; }
      const r = await loadProject(id);
      if (!alive) return;
      if (!r.ok) { setState("missing"); return; }
      dataRef.current = r.data; setLive(r.data);
      setTitle(r.data.project.title); setNeed(r.data.project.need ?? ""); setAudience(r.data.project.audience ?? "");
      setState({ savedAt: r.savedAt, recovered: r.recoveredFromPrevious });
      setReminder(reminderFor(id));
      document.title = `${r.data.project.title} | Atelier FormaSwift`;
    })();
    const onHide = () => flush();
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { alive = false; window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onVisibility); flush(); };
  }, [id, flush]);

  /** Applique une modification de la carte : historique pour annuler et rétablir, enregistrement différé. */
  const changeMap = useCallback((next: ProjectData, coalesce = false) => {
    const cur = dataRef.current; if (!cur) return;
    if (!coalesce || history.current.length === 0) {
      history.current.push(cur);
      if (history.current.length > HISTORY_LIMIT) history.current.shift();
    }
    future.current = [];
    dataRef.current = next; setLive(next); setHistVersion((v) => v + 1);
    schedulePersist();
  }, [schedulePersist]);

  /** Annuler et rétablir ne touchent jamais à la fiche (titre, besoin, public) saisie entre-temps. */
  const restore = useCallback((from: ProjectData[], to: ProjectData[], label: string) => {
    const cur = dataRef.current; const target = from.pop();
    if (!cur || !target) return;
    to.push(cur);
    const next = { ...target, project: cur.project };
    dataRef.current = next; setLive(next); setHistVersion((v) => v + 1); setStatus(label);
    schedulePersist();
  }, [schedulePersist]);
  const undo = useCallback(() => restore(history.current, future.current, "Modification annulée"), [restore]);
  const redo = useCallback(() => restore(future.current, history.current, "Modification rétablie"), [restore]);

  function edit(field: "title" | "need" | "audience", value: string) {
    if (field === "title") setTitle(value); else if (field === "need") setNeed(value); else setAudience(value);
    setStatus("Modification en cours");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const cur = dataRef.current; if (!cur) return;
      const t = field === "title" ? value : title, n = field === "need" ? value : need, a = field === "audience" ? value : audience;
      if (!t.trim()) { setProblem("Le titre ne peut pas être vide : la modification n'est pas enregistrée."); setStatus(""); return; }
      const project = { ...cur.project, title: t.trim(), need: n.trim() || undefined, audience: a.trim() || undefined };
      if (!n.trim()) delete project.need;
      if (!a.trim()) delete project.audience;
      const next = { ...cur, project };
      dataRef.current = next; setLive(next);
      persist(next);
    }, 800);
  }

  async function onExport() {
    const d = dataRef.current; if (!d) return;
    flush();
    downloadText(await exportJson(d), safeFilename(d.project.title, "json"));
    noteExport(d.project.id); setReminder(null);
    setStatus("Fichier JSON exporté. Conservez-le : c'est votre sauvegarde hors du navigateur.");
  }

  async function onDuplicate() {
    const d = dataRef.current; if (!d) return;
    const copy = duplicateProject(d, { title: `${d.project.title} (copie)` });
    const r = await saveProject(copy);
    if (!r.ok) { setProblem(r.message); return; }
    noteSaveSafe(copy.project.id);
    window.location.href = `/projet/?id=${encodeURIComponent(copy.project.id)}`;
  }

  const warnings = useMemo(() => (live ? validateProject(live).warnings : []), [live]);

  if (state === "loading") return <p className="meta" role="status">Chargement du projet.</p>;
  if (state === "missing" || !live) return (
    <>
      <h1>Projet introuvable</h1>
      <p className="lead">Ce projet n'existe pas dans ce navigateur, ou son enregistrement est illisible. Vos autres projets ne sont pas touchés.</p>
      <p><a className="btn" href="/">Retour à l'accueil</a></p>
    </>
  );

  const sum = summarizeProject(live);
  return (
    <>
      <p><a href="/">← Tous mes projets</a></p>
      <header>
        <h1>{live.project.title}</h1>
        <div className="bar" aria-hidden="true" />
        <p className="meta">Dernier enregistrement : {formatDate(state.savedAt)}</p>
      </header>

      <div role="status" aria-live="polite" className="sr">{status}</div>
      {state.recovered && <p className="notice" role="alert">La dernière sauvegarde de ce projet était altérée : la version précédente a été restaurée. Le fichier altéré est conservé dans le navigateur.</p>}
      {problem && <p className="notice" role="alert">{problem}</p>}
      {reminder && <p className="notice">{reminder}</p>}

      <section className="card" aria-labelledby="h-fiche">
        <h2 id="h-fiche">Fiche du projet</h2>
        <label className="f">Titre
          <input type="text" value={title} onChange={(e) => edit("title", e.target.value)} autoComplete="off" />
        </label>
        <div className="grid">
          <label className="f">Besoin professionnel <span className="hint">Facultatif</span>
            <textarea value={need} onChange={(e) => edit("need", e.target.value)} />
          </label>
          <label className="f">Public visé <span className="hint">Facultatif</span>
            <textarea value={audience} onChange={(e) => edit("audience", e.target.value)} />
          </label>
        </div>
        <p className="meta" aria-hidden="true">{status}</p>
      </section>

      <section className="card" aria-labelledby="h-carte">
        <h2 id="h-carte">Carte des compétences</h2>
        <p className="meta">Décomposez la situation professionnelle visée en compétences et composantes. L'ordre et la profondeur sont libres : une branche ne correspond pas forcément à un module.</p>
        <MindMapEditor data={live} onChange={(next, _m, coalesce) => changeMap(next, coalesce)} onUndo={undo} onRedo={redo} canUndo={history.current.length > 0 && histVersion >= 0} canRedo={future.current.length > 0 && histVersion >= 0}
          onAddObjective={(nodeId) => { const cur = dataRef.current; if (!cur) return; const r = addObjective(cur, "Nouvel objectif", [nodeId]); if (r.ok) { changeMap(r.data); setFocusObjective(r.id ?? null); } }} />
      </section>

      <section className="card" aria-labelledby="h-objectifs">
        <h2 id="h-objectifs">Objectifs et grains</h2>
        <ObjectivesEditor data={live} onChange={(next, _m, coalesce) => changeMap(next, coalesce)} onUndo={undo} onRedo={redo}
          canUndo={history.current.length > 0 && histVersion >= 0} canRedo={future.current.length > 0 && histVersion >= 0}
          focusObjectiveId={focusObjective} onFocused={() => setFocusObjective(null)} />
      </section>

      <section className="card" aria-labelledby="h-synth">
        <h2 id="h-synth">Synthèse</h2>
        <dl className="sum">
          <div><dt>Compétences et composantes</dt><dd>{sum.nodes}</dd></div>
          <div><dt>Objectifs</dt><dd>{sum.objectives}</dd></div>
          <div><dt>Activités</dt><dd>{sum.activities}</dd></div>
          <div><dt>Ressources</dt><dd>{sum.resources}</dd></div>
          <div><dt>Variantes</dt><dd>{sum.variants}</dd></div>
          <div><dt>Durée prévue</dt><dd>{sum.durationLabel}{!sum.durationComplete ? " (partielle)" : ""}</dd></div>
        </dl>
        {sum.activities === 0 && <p className="meta">Aucune activité pour l'instant : les objectifs et le scénario s'ajouteront dans les prochains lots de l'atelier.</p>}
      </section>

      <section className="card" aria-labelledby="h-ctrl">
        <h2 id="h-ctrl">Contrôles</h2>
        {warnings.length === 0 ? <p className="meta">Aucune alerte de conception.</p> : (
          <ul className="errs">{warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul>
        )}
        <p className="meta">Ces conseils sont facultatifs et ne bloquent rien.</p>
      </section>

      <section className="card" aria-labelledby="h-save">
        <h2 id="h-save">Sauvegarde et copie</h2>
        <p className="meta">Ce projet est enregistré dans ce navigateur, qui peut l'effacer (données de site supprimées, mode privé). Le fichier JSON exporté est la vraie sauvegarde.</p>
        <div className="row">
          <button type="button" onClick={() => void onExport()}>Exporter en JSON</button>
          <button type="button" className="secondary" onClick={() => void onDuplicate()}>Dupliquer ce projet</button>
        </div>
      </section>
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="meta" role="status">Chargement du projet.</p>}><Project /></Suspense>;
}
