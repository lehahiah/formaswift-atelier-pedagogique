"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { duplicateProject, exportJson, summarizeProject, validateProject, type Issue, type ProjectData } from "../../domain";
import { loadProject, saveProject } from "../../storage/store";
import { downloadText, formatDate, noteExport, noteSaveSafe, reminderFor, safeFilename } from "../lib/home";

type Loaded = { data: ProjectData; savedAt: string; recovered: boolean; warnings: Issue[] };

function Project() {
  const id = useSearchParams().get("id");
  const [state, setState] = useState<"loading" | "missing" | Loaded>("loading");
  const [title, setTitle] = useState("");
  const [need, setNeed] = useState("");
  const [audience, setAudience] = useState("");
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState("");
  const [reminder, setReminder] = useState<string | null>(null);
  const dataRef = useRef<ProjectData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!id) { setState("missing"); return; }
      const r = await loadProject(id);
      if (!alive) return;
      if (!r.ok) { setState("missing"); return; }
      dataRef.current = r.data;
      setTitle(r.data.project.title); setNeed(r.data.project.need ?? ""); setAudience(r.data.project.audience ?? "");
      setState({ data: r.data, savedAt: r.savedAt, recovered: r.recoveredFromPrevious, warnings: r.warnings });
      setReminder(reminderFor(id));
      document.title = `${r.data.project.title} | Atelier FormaSwift`;
    })();
    return () => { alive = false; };
  }, [id]);

  const persist = useCallback((next: ProjectData) => {
    saving.current = saving.current.then(async () => {
      const r = await saveProject(next);
      if (!r.ok) { setProblem(r.code === "PROJET_INVALIDE" ? "Les modifications ne respectent pas les règles du projet : elles n'ont pas été enregistrées." : r.message); setStatus(""); return; }
      noteSaveSafe(next.project.id);
      setProblem(""); setStatus(`Enregistré à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
      setReminder(reminderFor(next.project.id));
      setState((s) => (typeof s === "object" ? { ...s, data: next, warnings: validateProject(next).warnings } : s));
    });
  }, []);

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
      dataRef.current = next;
      persist(next);
    }, 800);
  }

  async function onExport() {
    const d = dataRef.current; if (!d) return;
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

  if (state === "loading") return <p className="meta" role="status">Chargement du projet.</p>;
  if (state === "missing") return (
    <>
      <h1>Projet introuvable</h1>
      <p className="lead">Ce projet n'existe pas dans ce navigateur, ou son enregistrement est illisible. Vos autres projets ne sont pas touchés.</p>
      <p><a className="btn" href="/">Retour à l'accueil</a></p>
    </>
  );

  const sum = summarizeProject(state.data);
  return (
    <>
      <p><a href="/">← Tous mes projets</a></p>
      <header>
        <h1>{state.data.project.title}</h1>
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
        {sum.activities === 0 && <p className="meta">Le projet est vide : la carte des compétences, les objectifs et le scénario s'ajouteront dans les prochains lots de l'atelier.</p>}
      </section>

      <section className="card" aria-labelledby="h-ctrl">
        <h2 id="h-ctrl">Contrôles</h2>
        {state.warnings.length === 0 ? <p className="meta">Aucune alerte de conception.</p> : (
          <ul className="errs">{state.warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul>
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
