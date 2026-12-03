"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  createVersion, deleteVersion, objectiveLevel, referenceId, renameVersion, setVersionJustification, setVersionNeeds, setVersionObjectiveLevel, versionDiff, versionDurations,
  type OpResult, type ProjectData,
} from "../../domain";
import { BLOOM_LEVELS } from "../../domain/bloom";
import { ConfirmDialog } from "./ConfirmDialog";

const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
/** Écart de durée lisible : « +30 min », « −1 h 15 ». */
const deltaText = (m: number) => (m === 0 ? "identique" : `${m > 0 ? "+" : "−"}${Math.abs(m) < 60 ? `${Math.abs(m)} min` : hm(Math.abs(m))}`);
/** Guillemets français : espaces insécables à l'intérieur, la citation n'est jamais coupée de ses guillemets. */
const fr = (t: string) => t.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»");

const WHY_SUGGESTIONS = ["Niveau du groupe", "Temps disponible", "Besoin de pratique", "Demande du commanditaire", "Contraintes de lieu ou de matériel"];

/**
 * Choix de la version travaillée (G2-31) : la référence, ou une version adaptée à un groupe.
 * Créer une version demande un seul champ, déjà rempli : la suite est guidée dans le panneau d'adaptation.
 */
export function VersionBar({ data, active, onSelect, onChange, startSignal = 0 }: {
  data: ProjectData; active: string; onSelect: (vid: string) => void; onChange: (next: ProjectData) => void;
  /** chaque incrément ouvre « Adapter pour un groupe » (bouton de l'encart qui suit un import de programme) */
  startSignal?: number;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const vs = data.entities.variants;
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { d.showModal(); nameRef.current?.select(); }
    if (!open && d.open) d.close();
  }, [open]);
  const refId = referenceId(data);
  const start = () => { setName(`Groupe ${vs.length}`); setErr(""); setOpen(true); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (startSignal > 0) start(); }, [startSignal]);
  const create = () => {
    const r = createVersion(data, name.trim() || `Groupe ${vs.length}`, "");
    if (!r.ok) { setErr(r.reason); return; }
    onChange(r.data); onSelect(r.versionId!);
    setOpen(false);
  };
  return (
    <div className="vbar" role="group" aria-label="Version de la formation">
      {vs.length > 1 && <span className="vlbl">Version :</span>}
      {vs.length > 1 && vs.map((v) => (
        <button key={v.id} type="button" className="vchip" aria-pressed={v.id === active} onClick={() => onSelect(v.id)}>
          {v.id === refId ? "Référence" : v.name}
        </button>
      ))}
      {vs.length <= 1 && <span className="vhint">Un groupe a des besoins particuliers ? Adaptez le déroulé pour lui, sans toucher à votre version de référence.</span>}
      <button type="button" className="vchip add" onClick={start}>+ Adapter pour un groupe</button>
      <dialog ref={ref} className="vdlg" aria-labelledby="vd-title" onCancel={(e) => { e.preventDefault(); setOpen(false); }}>
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <h2 id="vd-title">Adapter pour un groupe</h2>
          <p className="meta">Votre déroulé est copié : vous modifiez la copie, la référence reste intacte. L'atelier vous guide ensuite en trois étapes.</p>
          <label className="f">Nom du groupe
            <input ref={nameRef} type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </label>
          {err && <p className="notice" role="alert">{err}</p>}
          <div className="row">
            <button type="submit">Créer la version</button>
            <button type="button" className="secondary" onClick={() => setOpen(false)}>Annuler</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

/**
 * Adaptation au groupe, en tête de l'espace Activités quand une version adaptée est choisie : trois étapes guidées
 * (besoins du groupe, modification du déroulé, raisons des écarts) ; le facultatif est replié, les raisons courantes sont proposées.
 */
export function AdaptationPanel({ data, vid, onChange, onDeleted }: {
  data: ProjectData; vid: string; onChange: (next: ProjectData, coalesce?: boolean) => void; onDeleted: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const v = data.entities.variants.find((x) => x.id === vid);
  if (!v) return null;
  const apply = (r: OpResult, coalesce = false) => { if (r.ok) { onChange(r.data, coalesce); setNotice(""); } else setNotice(r.reason); };
  const diff = versionDiff(data, vid);
  const dur = versionDurations(data, vid);
  const delta = dur.version - dur.reference;
  const justified = diff.filter((x) => x.why).length;
  const steps = [Boolean(v.needs), diff.length > 0, diff.length > 0 && justified === diff.length];
  const next = steps.findIndex((x) => !x);
  const step = (i: number, title: string, children: ReactNode) => (
    <li key={i} className={`astep${steps[i] ? " done" : ""}${next === i ? " next" : ""}`}>
      <p className="astep-h"><span className="astep-n" aria-hidden="true">{steps[i] ? "✓" : i + 1}</span><span className="astep-t">{title}</span>{steps[i] && <span className="sr"> (fait)</span>}{next === i && <span className="badge">À faire maintenant</span>}</p>
      {children}
    </li>
  );
  return (
    <section className="adapt" aria-labelledby="h-adapt">
      <h3 id="h-adapt">Adaptation au groupe : {v.name}</h3>
      <p className="adur">Durée : <b>{hm(dur.version)}</b> <span className="meta">(référence {hm(dur.reference)}, écart <b className={delta ? "chg" : ""}>{deltaText(delta)}</b>)</span></p>
      {notice && <p className="notice" role="alert">{notice}</p>}
      <ol className="asteps">
        {step(0, "Notez les besoins du groupe", <>
          <textarea aria-label="Besoins du groupe" defaultValue={v.needs ?? ""} key={`b-${vid}`} placeholder="Niveau de départ, attentes, temps disponible, contraintes de lieu ou de matériel…" onChange={(e) => apply(setVersionNeeds(data, vid, e.target.value), true)} />
        </>)}
        {step(1, "Modifiez le déroulé ci-dessous", <>
          <p className="meta">{diff.length === 0 ? "Changez l'ordre, les durées, les activités, les formats ou les évaluations : chaque changement est relevé ici automatiquement." : `${diff.length} changement${diff.length > 1 ? "s" : ""} par rapport à la référence.`}</p>
          {data.entities.objectives.length > 0 && (
            <details className="alv">
              <summary>Changer le niveau visé d'un objectif pour ce groupe (facultatif)</summary>
              <ul className="plain">
                {data.entities.objectives.map((o) => {
                  const base = objectiveLevel(o);
                  const cur = v.objectiveLevels?.[o.id] ?? null;
                  return (
                    <li key={o.id} className="alv-row">
                      <span className="alv-lbl">{o.label}</span>
                      <label className="alv-sel">Niveau pour ce groupe
                        <select value={cur ?? ""} onChange={(e) => apply(setVersionObjectiveLevel(data, vid, o.id, e.target.value ? Number(e.target.value) : null))}>
                          <option value="">Comme la référence{base ? ` (${base.level} · ${base.name})` : ""}</option>
                          {BLOOM_LEVELS.map((b, i) => <option key={b.name} value={i + 1}>{i + 1} · {b.name}</option>)}
                        </select>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </>)}
        {step(2, `Dites pourquoi${diff.length ? ` (${justified} sur ${diff.length})` : ""}`, <>
          {diff.length === 0 ? <p className="meta">Les changements apparaîtront ici.</p> : (
            <>
              <p className="meta">Facultatif. Ces raisons sont reprises dans le syllabus et le dossier concepteur.</p>
              <ul className="adiff">
                {diff.map((x) => (
                  <li key={x.key}>
                    <span className="k">{x.kind}</span>
                    <span>{fr(x.text)}</span>
                    <input type="text" aria-label={`Pourquoi : ${x.text}`} placeholder="Pourquoi ?" defaultValue={x.why ?? ""} key={`${vid}-${x.key}-${x.why ?? ""}`}
                      onBlur={(e) => { if (e.target.value.trim() !== (x.why ?? "")) apply(setVersionJustification(data, vid, x.key, e.target.value)); }} />
                    {!x.why && (
                      <span className="whys" role="group" aria-label="Raisons courantes">
                        {WHY_SUGGESTIONS.map((w) => <button key={w} type="button" className="why" onClick={() => apply(setVersionJustification(data, vid, x.key, w))}>{w}</button>)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>)}
      </ol>

      <details className="amanage">
        <summary>Renommer ou supprimer cette version</summary>
        <div className="row">
          <label className="f">Nom du groupe
            <input type="text" defaultValue={v.name} key={`n-${vid}-${v.name}`} onBlur={(e) => { if (e.target.value.trim() !== v.name) apply(renameVersion(data, vid, e.target.value)); }} />
          </label>
          <button type="button" className="secondary sm" onClick={() => setConfirm(true)}>Supprimer cette version</button>
        </div>
      </details>

      <ConfirmDialog open={confirm} title="Supprimer cette version ?" onCancel={() => setConfirm(false)} actions={[
        { label: "Supprimer la version", onClick: () => { setConfirm(false); const r = deleteVersion(data, vid); if (r.ok) { onChange(r.data); onDeleted(); } else setNotice(r.reason); } },
        { label: "Garder", onClick: () => setConfirm(false), secondary: true },
      ]}>
        <p>La version « {v.name} » et tout son déroulé seront supprimés. La référence et les autres versions ne changent pas. « Annuler » permet de revenir en arrière.</p>
      </ConfirmDialog>
    </section>
  );
}
