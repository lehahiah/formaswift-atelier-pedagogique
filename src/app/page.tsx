"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ProgrammeImport } from "./components/ProgrammeImport";
import { loadOrganization, saveOrganization } from "../storage/organization";
import { createProject, duplicateProject, fixtureToAtelier, importJson, exportJson, type Issue, type Organization, type ProjectData } from "../domain";
import { deleteProject, listProjects, loadProject, requestPersistence, restoreRecord, saveProject, type StoredRecord } from "../storage/store";
import { downloadText, formatDate, MAX_IMPORT_BYTES, noteExport, noteSaveSafe, safeFilename } from "./lib/home";
import { burst, EXAMPLES } from "./lib/fx";
import fixture from "../../fixtures/T01_fixture.json";

type Item = { id: string; savedAt: string; revisions: number; title: string };
type Msg = { kind: "ok" | "notice"; text: string } | null;

export default function Home() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [storageOk, setStorageOk] = useState(true);
  const [msg, setMsg] = useState<Msg>(null);
  const [errors, setErrors] = useState<Issue[] | null>(null);
  const [title, setTitle] = useState("");
  const [need, setNeed] = useState("");
  const [audience, setAudience] = useState("");
  const [toDelete, setToDelete] = useState<Item | null>(null);
  const [undo, setUndo] = useState<{ rec: StoredRecord; title: string } | null>(null);
  const [pending, setPending] = useState<{ data: ProjectData; migrated?: string } | null>(null);
  const [exSel, setExSel] = useState(-1);
  const [org, setOrg] = useState<Organization | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await listProjects();
      const withTitles: Item[] = [];
      for (const p of list) {
        const r = await loadProject(p.id);
        withTitles.push({ ...p, title: r.ok ? r.data.project.title : `Projet illisible (${p.id})` });
      }
      withTitles.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
      setItems(withTitles);
      setStorageOk(true);
    } catch {
      setItems([]);
      setStorageOk(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { setOrg(loadOrganization()); }, []);

  const open = (id: string) => { window.location.href = `/projet/?id=${encodeURIComponent(id)}`; };

  async function persistAndOpen(d: ProjectData) {
    const r = await saveProject(d);
    if (!r.ok) { setMsg({ kind: "notice", text: `Enregistrement impossible : ${r.message}` }); return; }
    noteSaveSafe(d.project.id);
    open(d.project.id);
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setMsg({ kind: "notice", text: "Donnez un titre à votre projet." }); return; }
    const d = createProject({ title, need, audience });
    try { sessionStorage.setItem("fs-welcome", d.project.id); } catch { /* sans effet */ } // l'encart d'accueil du parcours s'affiche une fois
    await persistAndOpen(d);
  }

  async function onImported(d: ProjectData, orgPatch: Partial<Organization>, source: string) {
    if (org && Object.keys(orgPatch).length) saveOrganization({ ...org, ...orgPatch });
    try { sessionStorage.setItem(`fs-imported-${d.project.id}`, source); } catch { /* sans effet */ } // l'encart « Votre projet est prêt » s'affiche une fois
    await persistAndOpen(d);
  }

  async function onExample() {
    const base = fixtureToAtelier(fixture as unknown as Record<string, unknown>);
    // une copie à chaque ouverture : l'exemple d'origine n'est jamais modifié
    const copy = duplicateProject(base, { title: `Exemple : ${base.project.title}` });
    // les grains de la reconstruction de T01 n'ont pas d'intitulé : on leur en donne un lisible
    for (const g of copy.entities.grains) {
      const o = copy.entities.objectives.find((x) => x.id === g.objectiveIds[0]);
      if (!g.title && o) g.title = `Grain : ${o.label}`;
    }
    await persistAndOpen(copy);
  }

  async function onFile(file: File | undefined) {
    setErrors(null); setMsg(null);
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) { setErrors([{ code: "FICHIER_TROP_VOLUMINEUX", severity: "error", message: `Le fichier dépasse ${MAX_IMPORT_BYTES / 1024 / 1024} Mo : il ne ressemble pas à un projet FormaSwift.` }]); return; }
    const r = await importJson(await file.text());
    if (fileRef.current) fileRef.current.value = "";
    if (!r.ok) { setErrors(r.errors); return; } // import atomique : rien n'a été écrit
    if (items?.some((i) => i.id === r.data.project.id)) { setPending({ data: r.data, migrated: r.migratedFrom }); return; }
    await finishImport(r.data, r.migratedFrom);
  }

  async function finishImport(d: ProjectData, migrated?: string) {
    const s = await saveProject(d);
    if (!s.ok) { setMsg({ kind: "notice", text: `Enregistrement impossible : ${s.message}` }); return; }
    noteSaveSafe(d.project.id);
    await refresh(); // la liste d'abord : le message n'annonce jamais un projet encore absent de la liste
    setMsg({ kind: "ok", text: `Projet « ${d.project.title} » importé${migrated ? ` (fichier de la version ${migrated}, converti sans perte)` : ""}.` });
  }

  async function onDuplicate(it: Item) {
    const r = await loadProject(it.id);
    if (!r.ok) { setMsg({ kind: "notice", text: "Ce projet est illisible : duplication impossible." }); return; }
    const copy = duplicateProject(r.data, { title: `${r.data.project.title} (copie)` });
    const s = await saveProject(copy);
    if (!s.ok) { setMsg({ kind: "notice", text: `Duplication impossible : ${s.message}` }); return; }
    await refresh();
    setMsg({ kind: "ok", text: `Copie créée : « ${copy.project.title} ».` });
  }

  async function onExport(it: Item) {
    const r = await loadProject(it.id);
    if (!r.ok) { setMsg({ kind: "notice", text: "Ce projet est illisible : export impossible." }); return; }
    downloadText(await exportJson(r.data), safeFilename(r.data.project.title, "json"));
    noteExport(it.id);
    setMsg({ kind: "ok", text: `Fichier exporté : « ${r.data.project.title} ». Conservez-le : c'est votre sauvegarde hors du navigateur.` });
  }

  async function confirmDelete() {
    const it = toDelete; setToDelete(null);
    if (!it) return;
    const rec = await deleteProject(it.id);
    if (rec) setUndo({ rec, title: it.title });
    setMsg(null);
    await refresh();
  }

  async function onUndo() {
    if (!undo) return;
    const r = await restoreRecord(undo.rec);
    setMsg(r.ok ? { kind: "ok", text: `Projet « ${undo.title} » restauré avec ses révisions.` } : { kind: "notice", text: r.message });
    setUndo(null);
    await refresh();
  }

  return (
    <>
      <header className="hero">
        <p className="pillnote"><span className="dot" aria-hidden="true" />Vos projets restent dans ce navigateur : rien n'est envoyé nulle part</p>
        <h1>Quelle <mark>formation</mark> concevons-nous ?</h1>
        <div className="bar" aria-hidden="true" />
        <p className="lead">Concevez une formation en construisant la vôtre : situation professionnelle, compétences, objectifs. Téléchargez régulièrement une sauvegarde de vos projets.</p>
      </header>

      <div role="status" aria-live="polite">
        {msg && <p className={msg.kind === "ok" ? "ok" : "notice"}>{msg.text}</p>}
        {undo && (
          <p className="ok">
            Projet « {undo.title} » supprimé.{" "}
            <button type="button" className="secondary" onClick={() => void onUndo()}>Annuler la suppression</button>{" "}
            <span className="meta">Possible tant que cette page reste ouverte.</span>
          </p>
        )}
        {!storageOk && <p className="notice">Le stockage local de ce navigateur est indisponible (navigation privée ou données bloquées). Vous pouvez ouvrir une sauvegarde, mais rien ne sera conservé.</p>}
      </div>

      {errors && (
        <div className="notice" role="alert">
          <strong>Fichier refusé. Rien n'a été modifié dans vos projets.</strong>
          <ul className="errs">{errors.slice(0, 8).map((e, i) => <li key={i}>{e.message}</li>)}</ul>
          {errors.length > 8 && <p className="meta">Et {errors.length - 8} autre(s) erreur(s).</p>}
        </div>
      )}

      <section className="card composer" aria-labelledby="h-nouveau">
        <h2 id="h-nouveau">Nouveau projet</h2>
        <div className={reviewing ? "" : "choices"}>
        {!reviewing && <form onSubmit={(e) => void onCreate(e)} className="card choice" style={{ border: 0, padding: 0 }}>
          <h3>Partir de zéro</h3>
          <div className="ex">
            <span className="lbl" id="l-ex">Partir d'un exemple : un clic remplit les champs, vous les modifiez ensuite</span>
            <div className="exrow" role="group" aria-labelledby="l-ex">
              {EXAMPLES.map((x, i) => (
                <button key={x.title} type="button" aria-pressed={exSel === i}
                  onClick={(e) => { setTitle(x.title); setNeed(x.need); setAudience(x.audience); setExSel(i); burst(e.clientX, e.clientY); }}>{x.title}</button>
              ))}
            </div>
          </div>
          <label className="f">Titre du projet
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required aria-required="true" autoComplete="off" />
          </label>
          <div className="grid">
            <label className="f">Besoin professionnel <span className="hint">Facultatif</span>
              <textarea value={need} onChange={(e) => setNeed(e.target.value)} />
            </label>
            <label className="f">Public visé <span className="hint">Facultatif</span>
              <textarea value={audience} onChange={(e) => setAudience(e.target.value)} />
            </label>
          </div>
          <div><button type="submit">Créer le projet</button></div>
        </form>}
        {org && <ProgrammeImport org={org} onReview={setReviewing} onCreate={(d, patch, source) => void onImported(d, patch, source)} />}
        </div>
      </section>

      <section className="card" aria-labelledby="h-ouvrir">
        <h2 id="h-ouvrir">Pour démarrer</h2>
        <div className="quick">
          <button type="button" className="qcard" onClick={() => void onExample()}>
            <span className="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM9 9h6M9 13h6" /></svg></span>
            <span><b>Ouvrir l'exemple « Gérer un désaccord professionnel »</b><span className="sub">Un projet complet : carte, objectifs, activités</span></span>
          </button>
        </div>
        <label className="f">Ouvrir une sauvegarde (fichier téléchargé depuis l'atelier)
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={(e) => void onFile(e.target.files?.[0])} />
          <span className="hint">Le fichier est contrôlé en entier avant toute écriture : s'il est invalide ou altéré, vos projets restent intacts.</span>
        </label>
        <div className="row">
          <button type="button" className="secondary" onClick={() => void requestPersistence().then((p) => setMsg({ kind: p ? "ok" : "notice", text: p ? "Le navigateur a accepté de protéger les données de l'atelier." : "Le navigateur n'a pas accordé cette protection : exportez vos projets en JSON." }))}>
            Demander au navigateur de protéger mes données
          </button>
        </div>
      </section>

      <section className="card" aria-labelledby="h-reprendre">
        <h2 id="h-reprendre">Reprendre un projet</h2>
        {items === null ? <p className="meta">Chargement de vos projets.</p> : items.length === 0 ? (
          <p className="meta">Aucun projet pour l'instant. Créez-en un ci-dessous, ouvrez l'exemple ou ouvrez une sauvegarde.</p>
        ) : (
          <ul className="plain">
            {items.map((it) => (
              <li key={it.id} className="proj">
                <h3>{it.title}</h3>
                <span className="meta">Enregistré le {formatDate(it.savedAt)} · {it.revisions} révision(s)</span>
                <div className="row">
                  <button type="button" onClick={() => open(it.id)}>Ouvrir</button>
                  <button type="button" className="secondary" onClick={() => void onDuplicate(it)}>Dupliquer</button>
                  <button type="button" className="secondary" onClick={() => void onExport(it)}>Télécharger une sauvegarde</button>
                  <button type="button" className="secondary" onClick={() => setToDelete(it)}>Supprimer</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      

      

      <ConfirmDialog
        open={toDelete !== null} title="Supprimer ce projet ?" onCancel={() => setToDelete(null)}
        actions={[{ label: "Supprimer", onClick: () => void confirmDelete() }, { label: "Annuler", secondary: true, onClick: () => setToDelete(null) }]}
      >
        <p>« {toDelete?.title} » et ses {toDelete?.revisions} révision(s) locale(s) seront supprimés de ce navigateur. Une sauvegarde que vous auriez téléchargée n'est pas concernée. Vous pourrez annuler tant que cette page reste ouverte.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={pending !== null} title="Ce projet existe déjà" onCancel={() => setPending(null)}
        actions={[
          { label: "Remplacer", onClick: () => { const p = pending; setPending(null); if (p) void finishImport(p.data, p.migrated); } },
          { label: "Importer comme copie", secondary: true, onClick: () => { const p = pending; setPending(null); if (p) void finishImport(duplicateProject(p.data, { title: `${p.data.project.title} (importé)` }), p.migrated); } },
          { label: "Annuler", secondary: true, onClick: () => setPending(null) },
        ]}
      >
        <p>Un projet portant le même identifiant est déjà enregistré. « Remplacer » conserve l'ancienne version comme révision précédente ; « Importer comme copie » crée un nouveau projet.</p>
      </ConfirmDialog>
    </>
  );
}
