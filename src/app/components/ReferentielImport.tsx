"use client";
import { useRef, useState } from "react";
import { readPdfText } from "../lib/pdf";
import type { ProjectData } from "../../domain";
import { extractReferentiel, importReferentiel, keepAll, MAX_REFERENTIEL_CHARS, type Selection } from "../../domain/referentiel";

type Group = "competencies" | "objectives" | "criteria";
const GROUPS: { k: Group; title: string }[] = [
  { k: "competencies", title: "Compétences (carte)" },
  { k: "objectives", title: "Objectifs (verbe d'action)" },
  { k: "criteria", title: "Critères de réussite" },
];
const STEPS = ["1. Source", "2. Relecture", "3. Aperçu", "4. Ajouté"];

/**
 * Import d'un référentiel (G2-27, étape 1) : texte collé, repérage local des compétences, verbes et critères, relecture, aperçu, ajout.
 * Rien n'est ajouté sans relecture ; rien n'est supprimé ni remplacé ; le texte collé n'est pas conservé. Un seul « Annuler » défait l'ajout.
 */
export function ReferentielImport({ data, onApply }: { data: ProjectData; onApply: (next: ProjectData) => void }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [sel, setSel] = useState<Selection | null>(null);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState("");
  const [reading, setReading] = useState(false);
  const [fileInfo, setFileInfo] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  const go = (n: number) => { setStep(n); setTimeout(() => head.current?.focus(), 0); };
  const reset = () => { setStep(0); setSel(null); setMsg(""); setDone(""); };

  async function pickPdf(file: File | undefined) {
    if (!file) return;
    setMsg(""); setFileInfo(""); setReading(true);
    try {
      const r = await readPdfText(file);
      setText(r.text);
      if (!name.trim()) setName(file.name.replace(/\.pdf$/i, ""));
      const tables = r.tables === "cellules" ? " Tableaux lus d'après leurs cellules (grille du document)." : r.tables === "colonnes" ? " Tableaux : colonnes déduites de la mise en page, à vérifier avec attention." : "";
      setFileInfo(`${file.name} : ${r.pages} page(s) lue(s)${r.truncated ? " (les pages au-delà de 80 sont ignorées)" : ""}.${tables} Le texte extrait est ci-dessous : relisez-le, corrigez-le au besoin, puis analysez-le. Dans un tableau, les colonnes sont lues l'une après l'autre.`);
    } catch (e) { setMsg((e as Error).message || "Ce fichier n'a pas pu être lu."); }
    finally { setReading(false); }
  }

  function analyze() {
    if (!name.trim()) { setMsg("Indiquez le nom du référentiel : il sera rappelé dans la carte et la note interne."); return; }
    const e = extractReferentiel(text);
    if (e.competencies.length + e.objectives.length + e.criteria.length === 0) {
      setMsg("Rien n'a été reconnu. Collez le passage qui liste les compétences (lignes commençant par « Bloc », « Compétence » ou « C1.1 »), des puces commençant par un verbe à l'infinitif, et une ligne « Critères d'évaluation : … ».");
      return;
    }
    setMsg(""); setSel(keepAll(e)); go(1);
  }
  const count = (s: Selection) => GROUPS.reduce((n, g) => n + s[g.k].filter((x) => x.keep).length, 0);
  const total = (s: Selection) => GROUPS.reduce((n, g) => n + s[g.k].length, 0);
  function patch(k: Group, i: number, p: { keep?: boolean; text?: string }) {
    setSel((s) => (s ? { ...s, [k]: s[k].map((x, j) => (j === i ? { ...x, ...p } : x)) } : s));
  }
  function apply() {
    if (!sel) return;
    const r = importReferentiel(data, name, sel, new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }));
    if (!r.ok) { setMsg(r.reason); return; }
    onApply(r.data);
    const c = r.counts!;
    setDone(`${c.competencies} compétence(s), ${c.objectives} objectif(s) et ${c.criteria} critère(s) ajoutés à votre projet.`);
    setText(""); setSel(null); go(3);
  }

  if (!open) return <div className="row"><button type="button" className="secondary" onClick={() => setOpen(true)}>Importer un référentiel</button></div>;
  const on = (k: Group) => sel?.[k].filter((x) => x.keep).length ?? 0;
  const linked = sel ? sel.criteria.filter((c) => c.keep && typeof c.of === "number" && sel.objectives[c.of]?.keep).length : 0;
  return (
    <section className="refimp" aria-label="Importer un référentiel">
      <ol className="refsteps" aria-label="Étapes de l'import">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} data-done={i < step ? "1" : undefined}>{s}</li>)}</ol>
      {step === 0 && (
        <div className="refbody">
          <h3 ref={head} tabIndex={-1}>Que voulez-vous importer ?</h3>
          <label className="f">Nom du référentiel (rappelé dans la carte)
            <input id="ref-name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="Par exemple : titre professionnel, bloc 2" /></label>
          <label className="f">Fichier PDF (fiche France Compétences, REAC, référentiel)
            <input id="ref-pdf" type="file" accept="application/pdf,.pdf" disabled={reading} onChange={(e) => { void pickPdf(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <p className="meta" role="status" aria-live="polite">{reading ? "Lecture du PDF en cours…" : fileInfo}</p>
          <label className="f">Texte du référentiel (lu dans le PDF, ou à coller : fiche RNCP, référentiel de compétences, REAC)
            <textarea id="ref-text" rows={9} maxLength={MAX_REFERENTIEL_CHARS} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Bloc de compétences 1 : …\nC1.1 …\n- Identifier …\nCritères d'évaluation : … ; … ; …"} /></label>
          <p className="meta">Le fichier et le texte restent dans votre navigateur et ne sont pas conservés : seuls les éléments que vous retenez sont ajoutés au projet. Vérifiez que vous avez le droit de reprendre ces formulations.</p>
          {msg && <p className="refmsg" role="alert">{msg}</p>}
          <div className="row"><button type="button" onClick={analyze}>Analyser le texte</button><button type="button" className="secondary" onClick={() => { setOpen(false); reset(); }}>Fermer</button></div>
        </div>
      )}
      {step === 1 && sel && (
        <div className="refbody">
          <h3 ref={head} tabIndex={-1}>Relisez ce que l'application a trouvé</h3>
          <p className="meta" role="status" aria-live="polite">Décochez ce qui ne convient pas, corrigez le texte. Chaque élément rappelle la phrase d'origine. <b>{count(sel)} retenus sur {total(sel)}.</b></p>
          <div className="refcols">
            {GROUPS.map((g) => (
              <fieldset key={g.k} className="refcol"><legend>{g.title} ({on(g.k)}/{sel[g.k].length})</legend>
                {sel[g.k].length === 0 && <p className="meta">Aucun élément repéré.</p>}
                {sel[g.k].map((it, i) => (
                  <div key={i} className="refit" data-off={it.keep ? undefined : "1"}>
                    <input type="checkbox" checked={it.keep} onChange={(e) => patch(g.k, i, { keep: e.target.checked })} aria-label={`Retenir : ${it.text}`} />
                    <textarea rows={Math.max(1, Math.ceil(it.text.length / 30))} value={it.text} onChange={(e) => patch(g.k, i, { text: e.target.value.replace(/\n/g, " ") })} aria-label={`Texte retenu, ${g.title}`} />
                    <div className="refsrc">
                      {"level" in it && it.level && <span className={`chip${"warn" in it && it.warn ? " w" : ""}`}>{it.level}</span>}
                      {"of" in it && typeof it.of === "number" && sel.objectives[it.of] && <span className="chip">Compétence : {sel.objectives[it.of]!.text.length > 48 ? `${sel.objectives[it.of]!.text.slice(0, 47)}…` : sel.objectives[it.of]!.text}</span>}
                      Dans le texte : « {it.source} »{"warn" in it && it.warn ? <><br />{it.warn}</> : null}
                    </div>
                  </div>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="row"><button type="button" className="secondary" onClick={() => go(0)}>Retour</button><button type="button" disabled={count(sel) === 0} onClick={() => go(2)}>Voir ce qui sera ajouté</button></div>
        </div>
      )}
      {step === 2 && sel && (
        <div className="refbody">
          <h3 ref={head} tabIndex={-1}>Voici ce qui sera ajouté à votre projet</h3>
          <ul className="plain">
            <li><b>{on("competencies")}</b> compétence(s) ajoutée(s) à la carte, sous une branche « Référentiel : {name.trim()} ».</li>
            <li><b>{on("objectives")}</b> objectif(s) ajouté(s), reliés à leur compétence.</li>
            <li><b>{on("criteria")}</b> critère(s) ajouté(s){linked > 0 ? <> : <b>{linked}</b> rattaché(s) à leur compétence (une évaluation par compétence, reliée à son objectif){on("criteria") - linked > 0 ? <>, les autres dans une évaluation commune</> : null}</> : <> dans une nouvelle évaluation sans activité</>} ; vous rattachez ensuite ces évaluations à des activités dans l'espace Activités.</li>
            <li>Rien de ce qui existe n'est modifié ni supprimé. Le bouton « Annuler » défait tout l'ajout d'un seul geste.</li>
            <li>Le nom du référentiel et la date sont notés dans la note interne du projet (jamais dans la version apprenant).</li>
          </ul>
          {msg && <p className="refmsg" role="alert">{msg}</p>}
          <div className="row"><button type="button" className="secondary" onClick={() => go(1)}>Retour à la relecture</button><button type="button" onClick={apply}>Ajouter au projet</button></div>
        </div>
      )}
      {step === 3 && (
        <div className="refbody">
          <h3 ref={head} tabIndex={-1}>Import terminé</h3>
          <p role="status">{done} Retrouvez-les dans la carte ci-dessous, les objectifs et les activités.</p>
          <div className="row"><button type="button" className="secondary" onClick={() => { reset(); }}>Importer un autre passage</button><button type="button" onClick={() => { setOpen(false); reset(); }}>Fermer</button></div>
        </div>
      )}
    </section>
  );
}
