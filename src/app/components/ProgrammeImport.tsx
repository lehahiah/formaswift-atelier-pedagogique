"use client";
import { useEffect, useRef, useState } from "react";
import { draftToProject, draftTotals, extractProgramme, spreadSequence, type OfferField, type ProgrammeDraft } from "../../domain/programmeImport";
import { ACTIVITY_FORMATS } from "../../domain/constants";
import { ACTIVITY_FORMAT_LABELS, type Organization, type ProjectData } from "../../domain";

const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
const OFFER_LABELS: Record<OfferField, string> = {
  prerequisites: "Prérequis", durationText: "Durée", modalitiesText: "Modalités", methodsText: "Méthodes", evaluationText: "Évaluation", sanction: "Sanction",
  price: "Tarif", accessDelay: "Délai d'accès", groupSize: "Effectif", schedule: "Horaires", trainers: "Formateurs", financing: "Financement", results: "Résultats",
  refPedagogical: "Référent pédagogique", refAdministrative: "Référent administratif",
};
const PASTED = "texte collé";
type Phase = { kind: "idle" } | { kind: "reading"; name: string } | { kind: "review"; name: string; draft: ProgrammeDraft };

/**
 * « J'ai déjà un programme ou un syllabus » (G2-32) : déposer un PDF, un Word ou coller le texte, relire sur une seule page ce que
 * l'atelier a trouvé, puis créer le projet (version de référence). Rien n'est enregistré avant « Créer le projet ». Le document n'est pas conservé.
 */
export function ProgrammeImport({ org, onCreate, onReview }: {
  org: Organization; onCreate: (d: ProjectData, orgPatch: Partial<Organization>, source: string) => void; onReview?: (on: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [err, setErr] = useState("");
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [objOn, setObjOn] = useState<boolean[]>([]);
  const [seqOn, setSeqOn] = useState<boolean[]>([]);
  const [offerOn, setOfferOn] = useState(true);
  const [orgOn, setOrgOn] = useState(true);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { onReview?.(phase.kind === "review"); if (phase.kind === "review") headRef.current?.focus(); }, [phase.kind, onReview]);

  const analyse = (name: string, text: string) => {
    const draft = extractProgramme(text);
    setObjOn(draft.objectives.map(() => true)); setSeqOn(draft.sequences.map(() => true)); setOfferOn(true); setOrgOn(true);
    setPhase({ kind: "review", name, draft });
  };
  async function onFile(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setErr(""); setPhase({ kind: "reading", name: file.name });
    try {
      const low = file.name.toLowerCase();
      let text: string;
      if (low.endsWith(".pdf") || file.type === "application/pdf") text = (await (await import("../lib/pdf")).readPdfRows(file)).text;
      else if (low.endsWith(".docx")) text = await (await import("../lib/docx")).readDocxText(file);
      else if (low.endsWith(".txt") || file.type.startsWith("text/")) text = await file.text();
      else if (low.endsWith(".doc")) throw new Error("Les anciens fichiers Word (.doc) ne sont pas lus : enregistrez-le en .docx depuis Word, ou collez son texte.");
      else throw new Error("Ce type de fichier n'est pas lu : déposez un PDF, un Word (.docx) ou collez le texte.");
      analyse(file.name, text);
    } catch (e) { setErr((e as Error).message || "Ce fichier n'a pas pu être lu."); setPhase({ kind: "idle" }); }
  }
  const setDraft = (f: (d: ProgrammeDraft) => ProgrammeDraft) => setPhase((p) => (p.kind === "review" ? { ...p, draft: f(structuredClone(p.draft)) } : p));

  if (phase.kind !== "review") return (
    <div className="pimp choice">
      <h3>J'ai déjà un programme ou un syllabus</h3>
      <p className="meta">L'atelier en reprend le titre, le public, les objectifs, le plan avec les durées et les mentions. Vous relisez avant que rien ne soit créé.</p>
      <div className={`drop${over ? " over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void onFile(e.dataTransfer.files?.[0]); }}>
        <b>Déposez votre document ici</b>
        <span className="fmts" aria-label="Formats acceptés"><span>PDF</span><span>WORD</span><span>TEXTE</span></span>
        <div className="row center">
          <button type="button" onClick={() => fileRef.current?.click()}>Choisir un fichier</button>
          <button type="button" className="linkbtn" aria-expanded={pasting} onClick={() => setPasting((x) => !x)}>ou coller le texte</button>
        </div>
        <input ref={fileRef} type="file" className="sr" tabIndex={-1} aria-label="Programme ou syllabus (PDF, Word ou texte)" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={(e) => void onFile(e.target.files?.[0])} />
        <span className="meta">Le document est lu dans votre navigateur et n'est pas conservé.</span>
      </div>
      {pasting && (
        <div className="pimp-paste">
          <label className="f">Texte du programme
            <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Collez ici le programme ou le syllabus (depuis Word, un PDF ou une page web)." />
          </label>
          <div><button type="button" disabled={!pasted.trim()} onClick={() => { setErr(""); analyse(PASTED, pasted); }}>Lire ce texte</button></div>
        </div>
      )}
      {phase.kind === "reading" && <p className="meta" role="status">Lecture de « {phase.name} »…</p>}
      {err && <p className="notice" role="alert">{err}</p>}
    </div>
  );

  const d = phase.draft;
  const tot = draftTotals({ ...d, sequences: d.sequences.filter((_, i) => seqOn[i] !== false) });
  const nObj = objOn.filter(Boolean).length;
  const nAct = d.sequences.reduce((n, s, i) => n + (seqOn[i] !== false ? s.activities.length : 0), 0);
  const offerKeys = (Object.keys(d.offer) as OfferField[]).filter((k) => d.offer[k]);
  const orgPatch: Partial<Organization> = {};
  if (d.org.handicap && !org.handicap?.trim()) orgPatch.handicap = d.org.handicap;
  if (d.org.contact && !org.contact?.trim()) orgPatch.contact = d.org.contact;
  const checks = d.objectives.filter((o, i) => o.warn && objOn[i]).length + (tot.missing > 0 ? 1 : 0);
  const nothing = d.objectives.length === 0 && d.sequences.length === 0;
  const create = () => {
    const source = phase.name === PASTED ? "" : phase.name;
    const p = draftToProject(d, { objectives: objOn, sequences: seqOn, offer: offerOn, ...(source ? { source, date: new Date().toLocaleDateString("fr-FR") } : {}) });
    onCreate(p, orgOn ? orgPatch : {}, source);
  };

  return (
    <section className="pimp-review" aria-labelledby="h-pimp">
      <div className="row between">
        <h2 id="h-pimp" ref={headRef} tabIndex={-1}>Voici ce que l'atelier a trouvé</h2>
        <span className="meta">{phase.name}</span>
      </div>
      <div className="pills" aria-label="Résumé">
        <span className="pill">{d.objectives.length} objectif{d.objectives.length > 1 ? "s" : ""}</span>
        <span className="pill">{d.sequences.length} séquence{d.sequences.length > 1 ? "s" : ""}, {tot.activities} activité{tot.activities > 1 ? "s" : ""}</span>
        <span className="pill">{offerKeys.length + (d.noPrerequisites ? 1 : 0)} mention{offerKeys.length > 1 ? "s" : ""} du programme</span>
        {checks > 0 && <span className="pill warn">{checks} point{checks > 1 ? "s" : ""} à vérifier</span>}
      </div>
      {nothing
        ? <p className="notice">L'atelier n'a reconnu ni objectifs ni plan dans ce document. Vous pouvez créer le projet avec le titre seulement, ou essayer en collant le texte (un PDF scanné ou mis en page en images ne se lit pas).</p>
        : <p className="meta">Décochez ce qui ne doit pas être repris, corrigez ce qui est mal lu. Les points à vérifier ne bloquent rien et restent modifiables ensuite.</p>}

      <div className="psec">
        <h3>La formation</h3>
        <label className="f">Titre<input id="pimp-title" type="text" value={d.title} onChange={(e) => { const v = e.target.value; setDraft((x) => ({ ...x, title: v })); }} /></label>
        <dl className="kv">
          <dt>Public</dt><dd>{d.audience ?? <span className="missing">Non trouvé : à compléter plus tard</span>}</dd>
          <dt>Prérequis</dt><dd>{d.noPrerequisites ? "Aucun prérequis" : d.offer.prerequisites ?? <span className="missing">Non trouvés</span>}</dd>
          <dt>Durée annoncée</dt><dd>{d.offer.durationText ?? <span className="missing">Non trouvée</span>}</dd>
        </dl>
      </div>

      {d.objectives.length > 0 && (
        <div className="psec">
          <h3>Objectifs</h3>
          <ul className="pobjs">
            {d.objectives.map((o, i) => (
              <li key={i} className={objOn[i] ? "" : "off"}>
                <input type="checkbox" id={`po-${i}`} checked={objOn[i] ?? true} onChange={(e) => { const v = e.target.checked; setObjOn((a) => a.map((x, k) => (k === i ? v : x))); }} />
                <label htmlFor={`po-${i}`} className="po-t">{o.label}</label>
                <span className="po-m">
                  {o.warn ? <>
                    <span className="badge warn">À vérifier : verbe peu observable</span>
                    {o.suggestion && <><span>Proposition : « {o.suggestion} »</span>
                      <button type="button" className="linkbtn" onClick={() => setDraft((x) => { const ob = x.objectives[i]!; ob.label = o.suggestion!; delete ob.warn; delete ob.suggestion; return x; })}>Utiliser la proposition</button></>}
                  </> : o.level ? <span className="badge">Niveau {o.level.level} · {o.level.name}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {d.sequences.length > 0 && (
        <div className="psec">
          <h3>Plan et durées</h3>
          <div className="tablebox">
            <table className="pplan">
              <thead><tr><th scope="col">Activité</th><th scope="col">Format proposé</th><th scope="col">Durée (min)</th></tr></thead>
              <tbody>
                {d.sequences.map((s, si) => {
                  const empty = s.activities.filter((a) => a.durationMin === null).length;
                  return [
                    <tr key={`s${si}`} className={`pseq${seqOn[si] === false ? " off" : ""}`}><td colSpan={3}>
                      <label className="pseq-l"><input type="checkbox" checked={seqOn[si] ?? true} onChange={(e) => { const v = e.target.checked; setSeqOn((a) => a.map((x, k) => (k === si ? v : x))); }} /> {s.title}</label>
                      {s.announcedMin !== null && <span className="meta"> · annoncée {hm(s.announcedMin)}</span>}
                      {s.announcedMin !== null && empty > 0 && <button type="button" className="linkbtn" onClick={() => setDraft((x) => { x.sequences[si] = spreadSequence(x.sequences[si]!); return x; })}>Répartir {hm(s.announcedMin)} à parts égales</button>}
                    </td></tr>,
                    ...s.activities.map((a, ai) => (
                      <tr key={`a${si}-${ai}`} className={seqOn[si] === false ? "off" : ""}>
                        <td>{a.title}</td>
                        <td><select aria-label={`Format : ${a.title}`} value={a.format ?? ""} onChange={(e) => { const v = e.target.value as (typeof ACTIVITY_FORMATS)[number] | ""; setDraft((x) => { const t = x.sequences[si]!.activities[ai]!; t.format = v || null; delete t.formatWord; return x; }); }}>
                          <option value="">À préciser</option>
                          {ACTIVITY_FORMATS.map((f) => <option key={f} value={f}>{ACTIVITY_FORMAT_LABELS[f]}</option>)}
                        </select></td>
                        <td><input type="number" min={0} step={5} inputMode="numeric" aria-label={`Durée en minutes : ${a.title}`} className={a.durationMin === null ? "isempty" : ""} placeholder="À saisir" value={a.durationMin ?? ""}
                          onChange={(e) => { const raw = e.target.value; const n = raw === "" ? null : Math.max(0, Math.round(Number(raw))); setDraft((x) => { x.sequences[si]!.activities[ai]!.durationMin = Number.isFinite(n as number) || n === null ? n : null; return x; }); }} /></td>
                      </tr>
                    )),
                  ];
                })}
              </tbody>
            </table>
          </div>
          <p className="ptot">Durées trouvées : <b>{hm(tot.found)}</b>{tot.announced !== null && <> · durée annoncée : <b>{hm(tot.announced)}</b></>}{tot.missing > 0 && <> · <span className="missing">{tot.missing} activité{tot.missing > 1 ? "s" : ""} sans durée</span></>}</p>
          {tot.announced !== null && tot.found !== tot.announced && <p className="pnote">Le document annonce {hm(tot.announced)}, les activités font {hm(tot.found)}. L'atelier ne comble pas l'écart : complétez les durées manquantes, ou gardez l'écart s'il correspond aux pauses ou à des temps non détaillés.</p>}
          <p className="meta">Les formats sont proposés d'après les mots du document (« Apport », « Atelier », « Jeu de rôle »…) ; un mot non reconnu laisse le format à préciser.</p>
        </div>
      )}

      {(offerKeys.length > 0 || d.noPrerequisites || Object.keys(orgPatch).length > 0) && (
        <div className="psec">
          <h3>Mentions du programme</h3>
          {(offerKeys.length > 0 || d.noPrerequisites) && <>
            <label className="pchk"><input type="checkbox" checked={offerOn} onChange={(e) => setOfferOn(e.target.checked)} /> Reprendre ces mentions dans la fiche du programme (espace Export)</label>
            <dl className="kv">{offerKeys.map((k) => <div key={k} className="kvr"><dt>{OFFER_LABELS[k]}</dt><dd>{d.offer[k]}</dd></div>)}</dl>
          </>}
          {Object.keys(orgPatch).length > 0 && <>
            <label className="pchk"><input type="checkbox" checked={orgOn} onChange={(e) => setOrgOn(e.target.checked)} /> Reprendre dans la fiche de votre structure, encore vide (elle sert à tous vos projets)</label>
            <dl className="kv">
              {orgPatch.handicap && <div className="kvr"><dt>Accessibilité</dt><dd>{orgPatch.handicap}</dd></div>}
              {orgPatch.contact && <div className="kvr"><dt>Contact</dt><dd>{orgPatch.contact}</dd></div>}
            </dl>
          </>}
        </div>
      )}

      <div className="pbar">
        <span className="meta" role="status">{nObj} objectif{nObj > 1 ? "s" : ""} et {nAct} activité{nAct > 1 ? "s" : ""} seront repris.</span>
        <div className="row">
          <button type="button" className="secondary" onClick={() => { setPhase({ kind: "idle" }); setPasting(false); }}>Changer de document</button>
          <button type="button" onClick={create} disabled={!d.title.trim()}>Créer le projet</button>
        </div>
      </div>
    </section>
  );
}
