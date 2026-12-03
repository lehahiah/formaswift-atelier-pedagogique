"use client";
import { useEffect, useRef, useState } from "react";
import type { OpResult, ProjectData } from "../../domain";
import { assessmentLevels, methodAdvice, METHODS_BY_LEVEL, setAssessmentMethods, suggestMethods } from "../../domain/assessmentMethods";

const same = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;

/**
 * « Comment évaluer ? » sous une évaluation (G2-34) : modalités proposées selon le niveau visé des objectifs jugés (une ou plusieurs,
 * en un clic), modalité libre, conseil non bloquant quand la modalité reste en dessous du niveau, tableau de repères.
 */
export function AssessmentMethods({ data, assessmentId, apply }: { data: ProjectData; assessmentId: string; apply: (r: OpResult, message: string) => void }) {
  const a = data.entities.assessments.find((x) => x.id === assessmentId);
  const [other, setOther] = useState("");
  const [table, setTable] = useState(false);
  if (!a) return null;
  const chosen = a.methods ?? [];
  const sug = suggestMethods(assessmentLevels(data, assessmentId).map((o) => o.level));
  const adv = methodAdvice(data, assessmentId);
  const shown = [...(sug?.methods ?? []), ...(sug?.lower?.methods ?? [])];
  const custom = chosen.filter((m) => !shown.some((s) => same(s, m)));
  const set = (list: string[], msg: string, kept = false) => apply(setAssessmentMethods(data, assessmentId, list, { kept }), msg);
  const toggle = (m: string) => {
    const on = chosen.some((c) => same(c, m));
    set(on ? chosen.filter((c) => !same(c, m)) : [...chosen, m], on ? `Modalité retirée : ${m}` : `Modalité retenue : ${m}`);
  };
  const chip = (m: string) => (
    <button key={m} type="button" className="mchip" aria-pressed={chosen.some((c) => same(c, m))} onClick={() => toggle(m)}>{m}</button>
  );

  return (
    <div className="amth" role="group" aria-label="Comment évaluer ?">
      <div className="amth-h"><b>Comment évaluer ?</b>
        <button type="button" className="linkbtn" onClick={() => setTable(true)}>Quelle modalité pour quel niveau ?</button>
      </div>
      {sug
        ? <p className="meta">Objectif de niveau « {sug.name} » : {sug.why} Cliquez une ou plusieurs propositions, ou écrivez la vôtre.</p>
        : <p className="meta">Reliez un objectif à cette évaluation (« Objectifs jugés ») : l'atelier proposera des modalités adaptées à son niveau. Vous pouvez aussi écrire la vôtre.</p>}
      {sug && <div className="mchips" role="group" aria-label={`Modalités proposées, niveau ${sug.name}`}>{sug.methods.map(chip)}</div>}
      {sug?.lower && <>
        <span className="mlow">Pour l'objectif de niveau « {sug.lower.name} » :</span>
        <div className="mchips" role="group" aria-label={`Modalités proposées, niveau ${sug.lower.name}`}>{sug.lower.methods.map(chip)}</div>
      </>}
      {custom.length > 0 && <div className="mchips" role="group" aria-label="Vos modalités">{custom.map(chip)}</div>}
      <form className="mother" onSubmit={(e) => { e.preventDefault(); const v = other.trim(); if (!v) return; if (!chosen.some((c) => same(c, v))) set([...chosen, v], `Modalité retenue : ${v}`); setOther(""); }}>
        <input type="text" aria-label="Autre modalité" placeholder="Autre modalité (ex. grille d'observation)" value={other} onChange={(e) => setOther(e.target.value)} autoComplete="off" />
        <button type="submit" className="secondary sm" disabled={!other.trim()}>Ajouter</button>
      </form>
      {adv && (
        <div className="madv" role="note">
          <span className="k">Conseil</span>
          <p>{adv.methods.map((m) => `« ${m} »`).join(", ")} {adv.methods.length > 1 ? "correspondent" : "correspond"} plutôt au niveau « {METHODS_BY_LEVEL[adv.methodsLevel - 1]!.name} ». Pour l'objectif « {adv.objectiveLabel} » (niveau « {METHODS_BY_LEVEL[adv.objectiveLevel - 1]!.name} »), une modalité de ce niveau montrera mieux l'acquis. Rien ne bloque.</p>
          <div className="row">
            <button type="button" className="mchip strong" onClick={() => set([adv.proposal], `Modalité remplacée : ${adv.proposal}`)}>Remplacer par : {adv.proposal}</button>
            <button type="button" className="mchip strong" onClick={() => set([...chosen, adv.proposal], `Modalité ajoutée : ${adv.proposal}`)}>Ajouter : {adv.proposal}</button>
            <button type="button" className="linkbtn" onClick={() => set(chosen, "Modalité gardée : le conseil reste visible dans les Contrôles", true)}>Garder {chosen.length > 1 ? "ces modalités" : `« ${chosen[0]} »`}</button>
          </div>
        </div>
      )}
      <MethodsTable open={table} onClose={() => setTable(false)} />
    </div>
  );
}

/** Tableau de repères « Quelle modalité pour quel niveau ? » (fenêtre). */
export function MethodsTable({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="mtable" aria-labelledby="mt-title" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="row between"><h2 id="mt-title">Quelle modalité pour quel niveau ?</h2><button type="button" className="secondary sm" onClick={onClose}>Fermer</button></div>
      <p className="meta">Repères indicatifs : plus le niveau visé est élevé, plus la personne doit faire, analyser ou produire, et plus l'évaluation la met en situation. Une évaluation peut combiner plusieurs modalités.</p>
      <div className="tablebox">
        <table>
          <thead><tr><th scope="col">Niveau visé</th><th scope="col">Ce que la personne montre</th><th scope="col">Modalités proposées</th></tr></thead>
          <tbody>{METHODS_BY_LEVEL.map((l) => (
            <tr key={l.level}><th scope="row"><span className={`lvl lv${l.level}`}>{l.level} · {l.name}</span></th><td>{l.shows}</td><td>{l.methods.join(", ")}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="meta">Rédigé par FormaSwift d'après la taxonomie de Bloom révisée (Anderson et Krathwohl, 2001).</p>
    </dialog>
  );
}
