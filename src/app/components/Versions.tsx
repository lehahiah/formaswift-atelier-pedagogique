"use client";
import { useEffect, useRef, useState } from "react";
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

/**
 * Choix de la version travaillée (G2-31) : la référence, ou une version adaptée à un groupe.
 * Créer une version copie la référence ; la référence n'est jamais modifiée par une adaptation.
 */
export function VersionBar({ data, active, onSelect, onChange }: {
  data: ProjectData; active: string; onSelect: (vid: string) => void; onChange: (next: ProjectData) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [needs, setNeeds] = useState("");
  const [err, setErr] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { d.showModal(); nameRef.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  const vs = data.entities.variants;
  const refId = referenceId(data);
  const create = () => {
    if (!name.trim()) { setErr("Donnez un nom à la version, par exemple le nom du groupe ou de l'entreprise."); return; }
    const r = createVersion(data, name, needs);
    if (!r.ok) { setErr(r.reason); return; }
    onChange(r.data); onSelect(r.versionId!);
    setOpen(false); setName(""); setNeeds(""); setErr("");
  };
  return (
    <div className="vbar" role="group" aria-label="Version de la formation">
      <span className="vlbl">Version :</span>
      {vs.map((v) => (
        <button key={v.id} type="button" className="vchip" aria-pressed={v.id === active} onClick={() => onSelect(v.id)}>
          {v.id === refId ? "Référence" : v.name}
        </button>
      ))}
      <button type="button" className="vchip add" onClick={() => setOpen(true)}>+ Adapter pour un groupe</button>
      <dialog ref={ref} className="vdlg" aria-labelledby="vd-title" onCancel={(e) => { e.preventDefault(); setOpen(false); }}>
        <h2 id="vd-title">Adapter la formation pour un groupe</h2>
        <p className="meta">L'atelier crée une copie du déroulé de référence (séquences, activités, évaluations). Vous modifiez la copie ; la référence reste intacte et l'atelier relève chaque écart.</p>
        <label className="f">Nom de la version
          <input ref={nameRef} type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : Groupe managers, Entreprise Dupont" autoComplete="off" />
        </label>
        <label className="f">Analyse des besoins du groupe <span className="hint">Facultatif : ce que vous avez appris du groupe (niveau, attentes, contraintes)</span>
          <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} />
        </label>
        {err && <p className="notice" role="alert">{err}</p>}
        <div className="row">
          <button type="button" onClick={create}>Créer la version</button>
          <button type="button" className="secondary" onClick={() => { setOpen(false); setErr(""); }}>Annuler</button>
        </div>
      </dialog>
    </div>
  );
}

/**
 * Adaptation au groupe, en tête de l'espace Activités quand une version adaptée est choisie : analyse des besoins,
 * niveau visé par objectif pour ce groupe, durée comparée, écarts calculés avec la référence et leur justification.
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
  return (
    <section className="adapt" aria-labelledby="h-adapt">
      <div className="row between">
        <h3 id="h-adapt">Adaptation au groupe : {v.name}</h3>
        <button type="button" className="secondary sm" onClick={() => setConfirm(true)}>Supprimer cette version</button>
      </div>
      <p className="meta">Vous modifiez la version « {v.name} ». La référence n'est pas touchée : chaque écart avec elle est relevé ci-dessous, et vous pouvez écrire pourquoi.</p>
      <div className="grid">
        <label className="f">Nom de la version
          <input type="text" defaultValue={v.name} key={`n-${vid}`} onBlur={(e) => { if (e.target.value.trim() !== v.name) apply(renameVersion(data, vid, e.target.value)); }} />
        </label>
        <label className="f">Analyse des besoins du groupe <span className="hint">Facultatif</span>
          <textarea defaultValue={v.needs ?? ""} key={`b-${vid}`} onChange={(e) => apply(setVersionNeeds(data, vid, e.target.value), true)} />
        </label>
      </div>
      {notice && <p className="notice" role="alert">{notice}</p>}

      <p className="adur">Durée de cette version : <b>{hm(dur.version)}</b> · référence : {hm(dur.reference)} · écart : <b className={delta > 0 ? "up" : delta < 0 ? "down" : ""}>{deltaText(delta)}</b></p>

      {data.entities.objectives.length > 0 && (
        <details className="alv">
          <summary>Niveau visé des objectifs pour ce groupe</summary>
          <p className="meta">Les objectifs sont communs à toutes les versions ; seul le niveau visé (marche de Bloom) peut changer pour ce groupe.</p>
          <ul className="plain">
            {data.entities.objectives.map((o) => {
              const base = objectiveLevel(o);
              const cur = v.objectiveLevels?.[o.id] ?? null;
              return (
                <li key={o.id} className="alv-row">
                  <span className="alv-lbl">{o.label}</span>
                  <span className="meta">Référence : {base ? `${base.level} · ${base.name}` : "non défini"}</span>
                  <label className="alv-sel">Pour ce groupe
                    <select value={cur ?? ""} onChange={(e) => apply(setVersionObjectiveLevel(data, vid, o.id, e.target.value ? Number(e.target.value) : null))}>
                      <option value="">Comme la référence</option>
                      {BLOOM_LEVELS.map((b, i) => <option key={b.name} value={i + 1}>{i + 1} · {b.name}</option>)}
                    </select>
                  </label>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <h4 className="adiff-h">Écarts avec la référence ({diff.length})</h4>
      {diff.length === 0 ? <p className="meta">Aucun écart pour l'instant : modifiez le déroulé ci-dessous (ordre, durées, activités, formats, évaluations), l'atelier relève chaque changement.</p> : (
        <ul className="adiff">
          {diff.map((x) => (
            <li key={x.key}>
              <span className="k">{x.kind}</span>
              <span>{fr(x.text)}</span>
              <label className="f">Pourquoi ? <span className="hint">Facultatif, repris dans le syllabus et le dossier concepteur</span>
                <input type="text" defaultValue={x.why ?? ""} key={`${vid}-${x.key}`} onBlur={(e) => { if (e.target.value.trim() !== (x.why ?? "")) apply(setVersionJustification(data, vid, x.key, e.target.value)); }} />
              </label>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog open={confirm} title="Supprimer cette version ?" onCancel={() => setConfirm(false)} actions={[
        { label: "Supprimer la version", onClick: () => { setConfirm(false); const r = deleteVersion(data, vid); if (r.ok) { onChange(r.data); onDeleted(); } else setNotice(r.reason); } },
        { label: "Garder", onClick: () => setConfirm(false), secondary: true },
      ]}>
        <p>La version « {v.name} » et tout son déroulé seront supprimés. La référence et les autres versions ne changent pas. « Annuler » permet de revenir en arrière.</p>
      </ConfirmDialog>
    </section>
  );
}
