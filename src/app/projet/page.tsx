"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { adaptationInfo, addObjective, computeCoverage, duplicateProject, exportJson, mergeVersion, projectVersion, referenceId, summarizeProject, validateProject, type Offer, type Organization, type ProjectData } from "../../domain";
import { loadProject, saveProject } from "../../storage/store";
import { MindMapEditor } from "../components/MindMapEditor";
import { ObjectivesEditor } from "../components/ObjectivesEditor";
import { ParcoursWidget } from "../components/ParcoursWidget";
import { ProgrammeEditor } from "../components/ProgrammeEditor";
import { DossierEditor } from "../components/DossierEditor";
import { openHelp } from "../components/HelpPanel";
import { ReferentielImport } from "../components/ReferentielImport";
import { ScenarioEditor } from "../components/ScenarioEditor";
import { AdaptationPanel, VersionBar } from "../components/Versions";
import { loadOrganization, saveOrganization } from "../../storage/organization";
import { downloadText, formatDate, noteExport, noteSaveSafe, reminderFor, safeFilename } from "../lib/home";

const HISTORY_LIMIT = 100;

/** Espaces de travail du projet : une page à la fois, adressable par le fragment d'URL (#carte). */
const SPACES = [
  ["vue", "Vue d'ensemble"], ["fiche", "Fiche"], ["carte", "Carte"], ["objectifs", "Objectifs"], ["activites", "Activités"], ["controles", "Contrôles"], ["export", "Export"],
] as const;
type Space = (typeof SPACES)[number][0];
const ICONS: Record<Space, string> = {
  vue: "M3 11l9-8 9 8M5 10v10h14V10",
  fiche: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
  carte: "M7.5 12H12c2 0 3-6 4.5-6M12 12c2 0 3 6 4.5 6M2.5 12a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M16.5 6a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M16.5 18a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0",
  objectifs: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M10.800 12a1.200 1.200 0 1 0 2.400 0a1.200 1.200 0 1 0-2.400 0",
  activites: "M4 6h16M4 12h10M4 18h13M19 10l2 2-2 2",
  controles: "M12 3l9 16H3zM12 10v4M12 17v.5",
  export: "M12 3v12M7 10l5 5 5-5M4 20h16",
};
const isSpace = (h: string): h is Space => SPACES.some(([k]) => k === h);
const spaceFromHash = (): Space => { const h = typeof window === "undefined" ? "" : window.location.hash.slice(1); return isSpace(h) ? h : "vue"; };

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
  const [space, setSpace] = useState<Space>("vue");
  const [guided, setGuided] = useState(true);
  const [welcome, setWelcome] = useState(false);
  const [imported, setImported] = useState<string | null>(null);
  const [adaptNow, setAdaptNow] = useState(0);
  const [pcOpen, setPcOpen] = useState(false);
  const [org, setOrg] = useState<Organization>({});
  const [chosenVersion, setChosenVersion] = useState<string | null>(null);
  const offerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [exported, setExported] = useState(false);
  const mapSel = useRef<string | undefined>(undefined); // sélection de la carte : mémorisée sans redessiner la page
  const rememberSel = useCallback((id: string) => { mapSel.current = id; }, []);
  const spaceReady = useRef(false);
  const [mobile, setMobile] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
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
    if (offerTimer.current) { clearTimeout(offerTimer.current); offerTimer.current = null; if (dataRef.current) persist(dataRef.current); }
  }, [persist]);

  // le menu des espaces vit dans la barre latérale sur grand écran, en barre d'onglets en bas sur téléphone
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const on = () => { setMobile(mq.matches); setSlot(document.getElementById("side-slot")); };
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  /** Navigation entre espaces : le fragment d'URL fait foi (retour arrière, favori, lien direct). */
  useEffect(() => {
    const sync = () => setSpace(spaceFromHash());
    sync();
    try { const g = window.localStorage.getItem("atelier-guide"); setGuided(g === null ? true : g === "1"); } catch { setGuided(true); } // le parcours est proposé par défaut, on peut le masquer
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    if (!spaceReady.current) { spaceReady.current = true; return; }
    window.scrollTo(0, 0);
    // le titre de l'espace reçoit le focus : une personne au clavier ou au lecteur d'écran sait où elle arrive
    const h = document.getElementById(`h-${space === "vue" ? "synth" : space === "controles" ? "ctrl" : space === "export" ? "save" : space}`);
    if (h && !(document.activeElement instanceof HTMLInputElement)) h.focus({ preventScroll: true });
  }, [space]);
  // le panneau du parcours, ouvert en grand après la création, se réduit dès qu'on change d'espace : il ne masque plus le contenu
  const lastSpace = useRef<string | null>(null);
  useEffect(() => { if (lastSpace.current !== null && lastSpace.current !== space) setPcOpen(false); lastSpace.current = space; }, [space]);
  const go = useCallback((s: Space) => { if (window.location.hash === `#${s}`) setSpace(s); else window.location.hash = s; }, []);
  const toggleGuided = useCallback(() => setGuided((g) => { const n = !g; try { window.localStorage.setItem("atelier-guide", n ? "1" : "0"); } catch { /* sans effet */ } return n; }), []);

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
      try { setChosenVersion(window.sessionStorage.getItem(`fs-version-${id}`)); } catch { /* sans effet */ }
      try { const src = window.sessionStorage.getItem(`fs-imported-${id}`); if (src !== null) { setImported(src); window.sessionStorage.removeItem(`fs-imported-${id}`); } } catch { /* sans effet */ }
      try { if (window.sessionStorage.getItem("fs-welcome") === id) { setWelcome(true); setPcOpen(true); window.sessionStorage.removeItem("fs-welcome"); } } catch { /* sans effet */ }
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

  useEffect(() => { setOrg(loadOrganization()); }, []);
  /** Fiche de l'offre : comme la fiche du projet, enregistrement différé sans historique d'annulation. */
  const changeOffer = useCallback((patch: Partial<Offer>) => {
    const cur = dataRef.current; if (!cur) return;
    const offer = { ...(cur.project.offer ?? {}), ...patch } as Offer;
    for (const k of Object.keys(offer) as (keyof Offer)[]) if (offer[k] === undefined) delete offer[k];
    const next = { ...cur, project: { ...cur.project, offer } };
    dataRef.current = next; setLive(next); setStatus("Modification en cours");
    if (offerTimer.current) clearTimeout(offerTimer.current);
    offerTimer.current = setTimeout(() => { offerTimer.current = null; if (dataRef.current) persist(dataRef.current); }, 800);
  }, [persist]);
  const changeOrg = useCallback((patch: Partial<Organization>) => {
    setOrg((cur) => { const next = { ...cur, ...patch }; if (!saveOrganization(next)) setProblem("Le navigateur ne conserve pas la fiche de l'organisme (stockage indisponible)."); return next; });
  }, []);

  async function onExport() {
    const d = dataRef.current; if (!d) return;
    flush();
    downloadText(await exportJson(d), safeFilename(d.project.title, "json"));
    noteExport(d.project.id); setReminder(null); setExported(true);
    setStatus("Sauvegarde téléchargée. Conservez ce fichier : il protège votre travail hors du navigateur.");
  }

  async function onDuplicate() {
    const d = dataRef.current; if (!d) return;
    const copy = duplicateProject(d, { title: `${d.project.title} (copie)` });
    const r = await saveProject(copy);
    if (!r.ok) { setProblem(r.message); return; }
    noteSaveSafe(copy.project.id);
    window.location.href = `/projet/?id=${encodeURIComponent(copy.project.id)}`;
  }

  /** Version travaillée (G2-31) : la référence par défaut ; une version supprimée ou annulée ramène à la référence. */
  const active = live && chosenVersion && live.entities.variants.some((v) => v.id === chosenVersion) ? chosenVersion : live ? referenceId(live) : "";
  const selectVersion = useCallback((vid: string) => {
    setChosenVersion(vid);
    try { if (id) window.sessionStorage.setItem(`fs-version-${id}`, vid); } catch { /* sans effet */ }
  }, [id]);
  /** Vue du projet réduite à la version choisie : le déroulé, les contrôles et les documents y travaillent sans voir les autres versions. */
  const proj = useMemo(() => (live ? (live.entities.variants.length > 1 ? projectVersion(live, active) : live) : null), [live, active]);
  const adaptation = useMemo(() => (live ? adaptationInfo(live, active) : undefined), [live, active]);
  const changeVersion = useCallback((next: ProjectData, coalesce = false) => {
    const cur = dataRef.current; if (!cur) return;
    changeMap(cur.entities.variants.length > 1 ? mergeVersion(cur, active, next) : next, coalesce);
  }, [changeMap, active]);
  const warnings = useMemo(() => (proj ? validateProject(proj).warnings : []), [proj]);

  if (state === "loading") return <p className="meta" role="status">Chargement du projet.</p>;
  if (state === "missing" || !live || !proj) return (
    <>
      <h1>Projet introuvable</h1>
      <p className="lead">Ce projet n'existe pas dans ce navigateur, ou son enregistrement est illisible. Vos autres projets ne sont pas touchés.</p>
      <p><a className="btn" href="/">Retour à l'accueil</a></p>
    </>
  );

  const sum = summarizeProject(proj);
  const cov = computeCoverage(proj);
  const multi = live.entities.variants.length > 1;
  const versionBar = <VersionBar data={live} active={active} onSelect={selectVersion} onChange={(next) => changeMap(next)} startSignal={adaptNow} />;
  const pc = (n: number, d: number) => (d === 0 ? 0 : Math.round((100 * n) / d));
  const nObj = live.entities.objectives.length;
  const linked = live.entities.objectives.filter((o) => o.nodeIds.length > 0).length;
  const target = (code: string): Space => (/OBJECTIF|GRAIN/.test(code) ? "objectifs" : "controles");
  const steps: { key: "fiche" | "carte" | "objectifs" | "activites" | "controles" | "export"; label: string; hint: string; done: boolean }[] = [
    { key: "fiche", label: "Décrire le besoin", hint: "Le besoin et le public, en quelques lignes.", done: Boolean(live.project.need) },
    { key: "carte", label: "Cartographier les compétences", hint: "Décomposer la situation visée en branches.", done: live.entities.nodes.length > 1 },
    { key: "objectifs", label: "Rédiger les objectifs", hint: "Un verbe d'action observable pour chacun.", done: nObj > 0 },
    { key: "activites", label: "Construire le déroulé", hint: "Séquences, activités, évaluations et critères.", done: proj.entities.activities.length > 0 },
    { key: "controles", label: "Relire les contrôles", hint: "Des conseils, rien ne bloque.", done: nObj > 0 && warnings.length === 0 },
    { key: "export", label: "Sauvegarder (télécharger le fichier)", hint: "Le fichier est votre vraie sauvegarde.", done: exported },
  ];
  const stepDone = (k: Space) => steps.some((x) => x.key === k && x.done);
  const counts: Partial<Record<Space, number>> = { carte: live.entities.nodes.length, objectifs: nObj, activites: proj.entities.activities.length, controles: warnings.length };
  const Meter = ({ label, n, d }: { label: string; n: number; d: number }) => (
    <div className="card meter"><span className="lbl">{label}</span><span className="big">{d === 0 ? "Pas encore" : `${n} sur ${d}`}</span><div className="track" aria-hidden="true"><i style={{ width: `${pc(n, d)}%` }} /></div></div>
  );
  const undoProps = { onUndo: undo, onRedo: redo, canUndo: history.current.length > 0 && histVersion >= 0, canRedo: future.current.length > 0 && histVersion >= 0 };

  const navEl = (
      <nav className={`pnav ${mobile ? "pnav-bottom" : "pnav-side"}`} aria-label="Espaces du projet">
        {SPACES.map(([k, l]) => (
          <a key={k} href={`#${k}`} aria-current={space === k ? "page" : undefined} onClick={(e) => { e.preventDefault(); go(k); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[k]} /></svg>
            <span className="lbl">{l}</span>
            {stepDone(k) && <span className="tick" role="img" aria-label="étape faite">✓</span>}
            {counts[k] !== undefined && <span className={`count${k === "controles" && counts[k] ? " alert" : ""}`}>{counts[k]}</span>}
          </a>
        ))}
      </nav>
  );

  return (
    <div className="pshell">
      {mobile ? navEl : slot ? createPortal(navEl, slot) : null}
      <div className="pmain">
        <div className="phead">
          <p><a href="/">← Tous mes projets</a></p>
          <div className="row between">
            <h1>{live.project.title}</h1>
            <span className="row headbtns">
              <button type="button" className="secondary sm" onClick={openHelp}>Aide</button>
              <button type="button" className="secondary sm" aria-pressed={guided} onClick={toggleGuided}>Mode guidé</button>
            </span>
          </div>
          <div className="bar" aria-hidden="true" />
          <p className="meta">Dernier enregistrement : {formatDate(state.savedAt)}</p>
        </div>

        <div role="status" aria-live="polite" className="sr">{status}</div>
        {state.recovered && <p className="notice" role="alert">La dernière sauvegarde de ce projet était altérée : la version précédente a été restaurée. Le fichier altéré est conservé dans le navigateur.</p>}
        {problem && <p className="notice" role="alert">{problem}</p>}
        {reminder && <p className="notice">{reminder}</p>}
        {imported !== null && (
          <section className="card ready" aria-labelledby="h-ready">
            <div className="row between">
              <h2 id="h-ready">Votre projet est prêt</h2>
              <button type="button" className="linkbtn" onClick={() => setImported(null)}>Fermer</button>
            </div>
            <p className="meta">Le programme {imported ? `« ${imported} » ` : ""}est devenu votre version de référence : {live.entities.objectives.length} objectif{live.entities.objectives.length > 1 ? "s" : ""}, {live.entities.sequences.length} séquence{live.entities.sequences.length > 1 ? "s" : ""}, {live.entities.activities.length} activité{live.entities.activities.length > 1 ? "s" : ""}. Et maintenant ?</p>
            <div className="nexts">
              <button type="button" className="nx main" onClick={() => { setImported(null); go("activites"); setAdaptNow((n) => n + 1); }}><b>Adapter pour un groupe</b><span>Un groupe a des besoins particuliers : l'atelier copie le déroulé et vous guide.</span></button>
              <button type="button" className="nx" onClick={() => { setImported(null); go("controles"); }}><b>Compléter ce qui manque</b><span>Durées, formats, évaluations : les contrôles disent quoi reprendre.</span></button>
              <button type="button" className="nx" onClick={() => { setImported(null); go("export"); }}><b>Produire les documents</b><span>Programme, déroulé, dossier, aux couleurs de votre structure.</span></button>
            </div>
          </section>
        )}

        {space === "vue" && (
          <>
            {multi && versionBar}
            <section className="card" aria-labelledby="h-synth">
              <h2 id="h-synth" tabIndex={-1}>Vue d'ensemble</h2>
              <div className="meters">
                <Meter label="Objectifs liés à une compétence" n={linked} d={nObj} />
                <Meter label="Objectifs avec une activité" n={cov.activities.numerator} d={cov.activities.denominator} />
                <Meter label="Objectifs avec une évaluation" n={cov.assessments.numerator} d={cov.assessments.denominator} />
              </div>
              <dl className="sum">
                <div><dt>Compétences et composantes</dt><dd>{sum.nodes}</dd></div>
                <div><dt>Objectifs</dt><dd>{sum.objectives}</dd></div>
                <div><dt>Activités</dt><dd>{sum.activities}</dd></div>
                <div><dt>Ressources</dt><dd>{sum.resources}</dd></div>
                {multi && <div><dt>Versions adaptées</dt><dd>{live.entities.variants.length - 1}</dd></div>}
                <div><dt>Durée prévue</dt><dd>{sum.durationLabel}{!sum.durationComplete ? " (partielle)" : ""}</dd></div>
              </dl>
              {sum.activities === 0 && <p className="meta">Aucune activité pour l'instant : le déroulé se construit dans l'espace Activités.</p>}
            </section>
            <section className="card" aria-labelledby="h-watch">
              <h2 id="h-watch">À regarder</h2>
              {warnings.length === 0 ? <p className="meta">Aucune alerte de conception.</p> : (
                <ul className="plain watch">
                  {warnings.slice(0, 3).map((w, i) => (
                    <li key={i}><span>{w.message}</span><button type="button" className="secondary sm" onClick={() => go(target(w.code))}>Voir</button></li>
                  ))}
                </ul>
              )}
              {warnings.length > 3 && <p className="meta">{warnings.length - 3} autre(s) dans l'espace Contrôles.</p>}
            </section>
          </>
        )}

        {space === "fiche" && (
          <section className="card" aria-labelledby="h-fiche">
            <h2 id="h-fiche" tabIndex={-1}>Fiche du projet</h2>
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
        )}

        {space === "carte" && (
          <section className="card" aria-labelledby="h-carte">
            <h2 id="h-carte" tabIndex={-1}>Carte des compétences</h2>
            <p className="meta">Décomposez la situation professionnelle visée en compétences et composantes. L'ordre et la profondeur sont libres : une branche ne correspond pas forcément à un module.</p>
            <ReferentielImport data={live} onApply={(next) => changeMap(next)} />
            <MindMapEditor data={live} onChange={(next, _m, coalesce) => changeMap(next, coalesce)} {...undoProps}
              initialSelected={mapSel.current} onSelectedChange={rememberSel}
              onAddObjective={(nodeId) => { const cur = dataRef.current; if (!cur) return; const r = addObjective(cur, "Nouvel objectif", [nodeId]); if (r.ok) { changeMap(r.data); setFocusObjective(r.id ?? null); go("objectifs"); } }} />
          </section>
        )}

        {space === "objectifs" && (
          <section className="card" aria-labelledby="h-objectifs">
            <h2 id="h-objectifs" tabIndex={-1}>Objectifs et grains</h2>
            {multi && <p className="meta">Les objectifs sont communs à toutes les versions ; la couverture affichée ici est celle de la référence. Le niveau visé pour un groupe se règle dans sa version (espace Activités).</p>}
            <ObjectivesEditor data={live} onChange={(next, _m, coalesce) => changeMap(next, coalesce)} {...undoProps}
              focusObjectiveId={focusObjective} onFocused={() => setFocusObjective(null)} />
          </section>
        )}

        {space === "activites" && (
          <section className="card" aria-labelledby="h-activites">
            <h2 id="h-activites" tabIndex={-1}>Déroulé de la formation</h2>
            {versionBar}
            {adaptation && <AdaptationPanel data={live} vid={active} onChange={(next, c) => changeMap(next, c)} onDeleted={() => selectVersion(referenceId(live))} />}
            <ScenarioEditor key={active} data={proj} onChange={(next, _m, coalesce) => changeVersion(next, coalesce)} {...undoProps} />
          </section>
        )}

        {space === "controles" && (
          <section className="card" aria-labelledby="h-ctrl">
            <h2 id="h-ctrl" tabIndex={-1}>Contrôles</h2>
            {multi && versionBar}
            {warnings.length === 0 ? <p className="meta">Aucune alerte de conception.</p> : (
              <ul className="errs">{warnings.map((w, i) => <li key={i}>{w.message} <button type="button" className="secondary sm" onClick={() => go(target(w.code))}>Voir</button></li>)}</ul>
            )}
            <p className="meta">Ces conseils sont facultatifs et ne bloquent rien.</p>
          </section>
        )}

        {space === "export" && (
          <section className="card" aria-labelledby="h-save">
            <h2 id="h-save" tabIndex={-1}>Sauvegarde et copie du projet</h2>
            <p className="meta">Ce projet est enregistré dans ce navigateur, qui peut l'effacer (données de site supprimées, mode privé). Téléchargez une sauvegarde et gardez le fichier sur votre ordinateur : c'est elle qui protège votre travail.</p>
            <div className="row">
              <button type="button" onClick={() => void onExport()}>Télécharger une sauvegarde</button>
              <button type="button" className="secondary" onClick={() => void onDuplicate()}>Dupliquer ce projet</button>
            </div>
          </section>
        )}
        {space === "export" && (
          <section className="card" aria-labelledby="h-etabli">
            <h2 id="h-etabli">Établi par</h2>
            <p className="meta">Ces deux informations figurent sur chaque document produit (page de garde, en-tête, premier paragraphe) : elles évitent qu'un programme soit pris pour un document FormaSwift. Saisies une seule fois, elles servent à tous vos projets.</p>
            <div className="row">
              <label className="f">Nom de la structure
                <input id="f-org-name" type="text" value={org.name ?? ""} autoComplete="organization" onChange={(e) => changeOrg({ name: e.target.value })} /></label>
              <label className="f">Personne qui a réalisé le document
                <input id="f-org-author" type="text" value={org.author ?? ""} autoComplete="name" onChange={(e) => changeOrg({ author: e.target.value })} /></label>
            </div>
          </section>
        )}
        {space === "export" && (
          <section className="card" aria-labelledby="h-prog">
            <h2 id="h-prog">Programme de formation et syllabus</h2>
            {multi && versionBar}
            <ProgrammeEditor data={proj} adaptation={adaptation} org={org} onOffer={changeOffer} onOrg={changeOrg} onNavigate={(k) => go(k)} />
          </section>
        )}
        {space === "export" && (
          <section className="card" aria-labelledby="h-dossier">
            <h2 id="h-dossier">Dossier de conception pédagogique</h2>
            <DossierEditor data={proj} org={org} adaptation={adaptation} />
          </section>
        )}
      </div>
      {guided && <ParcoursWidget steps={steps} open={pcOpen} onToggle={() => setPcOpen((o) => !o)} onGo={(k) => go(k)} onHide={toggleGuided} />}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="meta" role="status">Chargement du projet.</p>}><Project /></Suspense>;
}
