"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACTIVITY_FORMAT_LABELS, addActivity, addAssessment, addCriterion, addSequence, computeCoverage, computeDuration, computeModality, deleteActivity, deleteAssessment, deleteSequence,
  moveActivity, orderedScenario, programmeMentions, removeCriterion, renameCriterion, renameSequence, setActivityObjective, setAssessmentActivity, setAssessmentObjective, updateActivity,
  type ActivityPatch, type OpResult, type ProjectData,
} from "../../domain";
import { ACTIVITY_FORMATS } from "../../domain/constants";
import { AssessmentMethods } from "./AssessmentMethods";

const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
const FORMAT_COLORS: Record<string, string> = { apport: "var(--bl2)", groupe: "var(--accent)", individuel: "#00B6A3", situation: "var(--rose)" };
const STATE_TEXT = { ok: "Présent", partial: "Partiel", missing: "Manquant" } as const;

/**
 * Déroulé de la formation : séquences, activités (durée, format, lieu, objectifs), évaluations et critères.
 * Rien n'est supposé : durée, format et lieu absents restent « à préciser ». Annuler et rétablir sont ceux de la carte et des objectifs.
 */
export function ScenarioEditor({ data, onChange, onUndo, onRedo, canUndo, canRedo }: {
  data: ProjectData; onChange: (next: ProjectData, message: string, coalesce?: boolean) => void;
  onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean;
}) {
  const [notice, setNotice] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const sc = useMemo(() => orderedScenario(data), [data]);
  const acts = sc.flatMap((s) => s.activities);
  const objectives = data.entities.objectives;

  useEffect(() => {
    if (!focusId) return;
    const el = root.current?.querySelector<HTMLInputElement>(`#${CSS.escape(focusId)}`);
    if (el) { el.focus(); el.select?.(); el.scrollIntoView({ block: "center" }); setFocusId(null); }
  }, [focusId, data]);

  function apply(r: OpResult, message: string, focus?: string) {
    if (r.ok) { onChange(r.data, message); setNotice(message); if (focus) setFocusId(focus); } else setNotice(r.reason);
  }
  const patch = (id: string, p: ActivityPatch, message = "Activité modifiée") => apply(updateActivity(data, id, p), message);

  const facts = useMemo(() => {
    const has = acts.length > 0;
    const dur = has ? computeDuration(data) : null;
    const mod = has ? computeModality(data) : null;
    const fmt: Record<string, number> = { apport: 0, groupe: 0, individuel: 0, situation: 0, inconnu: 0 };
    for (const a of acts) { const k = a.format ?? "inconnu"; fmt[k] = (fmt[k] ?? 0) + (a.durationMin ?? 0); }
    return { dur, mod, fmt, cov: computeCoverage(data) };
  }, [data, acts]);
  const tot = acts.reduce((s, a) => s + (a.durationMin ?? 0), 0);
  const mentions = programmeMentions(data).filter((m) => [4, 5, 10, 11, 13].includes(m.n));
  const mod = facts.mod;
  const modSum = mod ? mod.psa.P + mod.psa.S + mod.psa.A + mod.psa.inconnu : 0;
  const alerts: string[] = [];
  for (const a of acts) if (!a.format) alerts.push(`Le format de l'activité « ${a.title} » est à préciser.`);
  for (const a of acts) if (a.objectiveIds.length === 0) alerts.push(`L'activité « ${a.title} » n'est reliée à aucun objectif.`);
  for (const o of objectives) {
    const c = facts.cov.byObjective[o.id];
    if (!c || c.activityIds.length === 0) alerts.push(`L'objectif « ${o.label} » n'a aucune activité.`);
    if (!c || c.criterionIds.length === 0) alerts.push(`L'objectif « ${o.label} » n'a aucune évaluation avec critère.`);
  }
  for (const e of data.entities.assessments) if (!data.entities.criteria.some((c) => c.assessmentId === e.id)) alerts.push("Une évaluation n'a aucun critère.");

  const objChips = (linked: string[], toggle: (oid: string, on: boolean) => void, label: string) => (
    <div className="sc-row2" role="group" aria-label={label}>
      <span className="lbl">{label}</span>
      {objectives.length === 0 ? <span className="meta">Aucun objectif : rédigez-les dans l'espace Objectifs.</span> : objectives.map((o) => (
        <button key={o.id} type="button" className="tg" aria-pressed={linked.includes(o.id)} onClick={() => toggle(o.id, !linked.includes(o.id))}>{o.label}</button>
      ))}
    </div>
  );

  const flat = acts.map((a) => a.id);
  return (
    <div className="sc" ref={root}>
      <div role="status" aria-live="polite" className="mapnotice">{notice}</div>
      <p className="meta">Construisez le déroulé : des séquences, des activités avec leur durée, leur format et leur lieu, reliées aux objectifs, puis les évaluations avec leurs critères. À droite, ce que cela donne et ce que cela apporte au programme de formation.</p>
      <div className="tools">
        <button type="button" className="secondary sm" disabled={!canUndo} onClick={onUndo}>Annuler</button>
        <button type="button" className="secondary sm" disabled={!canRedo} onClick={onRedo}>Rétablir</button>
      </div>
      <div className="sc-cols">
        <div className="sc-main">
          {sc.length === 0 && <p className="meta">Aucune séquence pour l'instant. Commencez par en ajouter une.</p>}
          {sc.map(({ sequence: s, activities }) => (
            <section key={s.id} className="card sc-seq" aria-label={`Séquence ${s.title}`} data-sequence={s.id}>
              <header>
                <input id={`seq-${s.id}`} type="text" aria-label="Titre de la séquence" key={s.title} defaultValue={s.title} autoComplete="off"
                  onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== s.title) apply(renameSequence(data, s.id, v), `Séquence renommée : ${v}`); }}
                  onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                <span className="dur">{hm(activities.reduce((n, a) => n + (a.durationMin ?? 0), 0))}</span>
                <button type="button" className="secondary sm" onClick={() => apply(deleteSequence(data, s.id), `Séquence supprimée : ${s.title}. Vous pouvez annuler.`)}>Supprimer la séquence</button>
              </header>
              {activities.map((a) => (
                <div key={a.id} className="sc-act" data-activity={a.id}>
                  <div className="sc-row1">
                    <input id={`act-${a.id}`} type="text" aria-label="Titre de l'activité" key={a.title} defaultValue={a.title} autoComplete="off"
                      onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== a.title) patch(a.id, { title: v }); }}
                      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                    <input type="number" min={0} step={5} aria-label="Durée en minutes" placeholder="min" key={String(a.durationMin)} defaultValue={a.durationMin ?? ""}
                      onBlur={(e) => { const raw = e.currentTarget.value.trim(); const v = raw === "" ? null : Number(raw); if (v === a.durationMin) return; patch(a.id, { durationMin: v }, v === null ? "Durée effacée" : `Durée : ${v} min`); }}
                      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                    <select aria-label="Format de l'activité" value={a.format ?? ""} onChange={(e) => patch(a.id, { format: (e.target.value || null) as ActivityPatch["format"] }, "Format modifié")}>
                      <option value="">Format à préciser</option>
                      {ACTIVITY_FORMATS.map((f) => <option key={f} value={f}>{ACTIVITY_FORMAT_LABELS[f]}</option>)}
                    </select>
                    <select aria-label="Lieu" value={a.location ?? ""} onChange={(e) => patch(a.id, { location: (e.target.value || null) as ActivityPatch["location"] }, "Lieu modifié")}>
                      <option value="">Lieu à préciser</option><option value="presentiel">Présentiel</option><option value="distance">À distance</option>
                    </select>
                    {a.location === "distance" && (
                      <select aria-label="Synchronisation" value={a.synchronization ?? ""} onChange={(e) => patch(a.id, { synchronization: (e.target.value || null) as ActivityPatch["synchronization"] }, "Synchronisation modifiée")}>
                        <option value="">Synchrone ou non ?</option><option value="synchrone">Synchrone</option><option value="asynchrone">Asynchrone</option>
                      </select>
                    )}
                    <div className="sc-ctr">
                      <button type="button" className="secondary sm" aria-label={`Monter l'activité « ${a.title} »`} disabled={flat[0] === a.id} onClick={() => apply(moveActivity(data, a.id, -1), `${a.title} monte`)}>↑</button>
                      <button type="button" className="secondary sm" aria-label={`Descendre l'activité « ${a.title} »`} disabled={flat[flat.length - 1] === a.id} onClick={() => apply(moveActivity(data, a.id, 1), `${a.title} descend`)}>↓</button>
                      <button type="button" className="secondary sm" aria-label={`Supprimer l'activité « ${a.title} »`} onClick={() => { const r = deleteActivity(data, a.id); if (r.ok) { onChange(r.data, `Activité supprimée : ${a.title}`); setNotice(`Activité supprimée : ${a.title}.${r.detachedAssessmentIds?.length ? " Les évaluations qui la suivaient deviennent autonomes." : ""} Vous pouvez annuler.`); } else setNotice(r.reason); }}>Supprimer</button>
                    </div>
                  </div>
                  {objChips(a.objectiveIds, (oid, on) => apply(setActivityObjective(data, a.id, oid, on), on ? "Objectif relié" : "Objectif détaché"), "Objectifs travaillés")}
                </div>
              ))}
              <div className="sc-add"><button type="button" className="secondary sm" onClick={() => { const r = addActivity(data, s.id); apply(r, "Activité ajoutée : saisissez son titre", r.ok ? `act-${r.id}` : undefined); }}>+ Ajouter une activité</button></div>
            </section>
          ))}
          <div><button type="button" className="secondary" onClick={() => { const r = addSequence(data); apply(r, "Séquence ajoutée : saisissez son titre", r.ok ? `seq-${r.id}` : undefined); }}>+ Ajouter une séquence</button></div>

          <section className="card sc-seq" aria-labelledby="h-evals">
            <header><h3 id="h-evals">Évaluations et critères</h3>
              <button type="button" className="secondary sm" onClick={() => apply(addAssessment(data), "Évaluation ajoutée : ajoutez ses critères")}>+ Ajouter une évaluation</button></header>
            {data.entities.assessments.length === 0 && <p className="meta sc-pad">Aucune évaluation pour l'instant.</p>}
            {data.entities.assessments.map((e) => {
              const links = data.relations.assessmentLinks.filter((l) => l.assessmentId === e.id).map((l) => l.objectiveId);
              const crit = data.entities.criteria.filter((c) => c.assessmentId === e.id);
              return (
                <div key={e.id} className="sc-ev" data-assessment={e.id}>
                  <div className="sc-row2">
                    <label className="lbl" htmlFor={`ea-${e.id}`}>Évaluation pendant</label>
                    <select id={`ea-${e.id}`} value={e.activityIds[0] ?? ""} onChange={(ev) => apply(setAssessmentActivity(data, e.id, ev.target.value || null), "Évaluation déplacée")}>
                      <option value="">Évaluation autonome</option>
                      {acts.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                    </select>
                    <button type="button" className="secondary sm" onClick={() => apply(deleteAssessment(data, e.id), "Évaluation supprimée. Vous pouvez annuler.")}>Supprimer l'évaluation</button>
                  </div>
                  {objChips(links, (oid, on) => apply(setAssessmentObjective(data, e.id, oid, on), on ? "Objectif jugé" : "Objectif retiré"), "Objectifs jugés")}
                  <AssessmentMethods data={data} assessmentId={e.id} apply={apply} />
                  <div className="lbl">Critères de réussite</div>
                  {crit.map((c, i) => (
                    <div key={c.id} className="sc-crit">
                      <input id={`crit-${c.id}`} type="text" aria-label={`Critère ${i + 1}`} key={c.label} defaultValue={c.label} autoComplete="off"
                        onBlur={(ev) => { const v = ev.currentTarget.value.trim(); if (!v) { apply(removeCriterion(data, c.id), "Critère vide supprimé"); return; } if (v !== c.label) apply(renameCriterion(data, c.id, v), "Critère modifié"); }}
                        onKeyDown={(ev) => { if (ev.key === "Enter") ev.currentTarget.blur(); }} />
                      <button type="button" className="secondary sm" aria-label={`Supprimer le critère ${i + 1}`} onClick={() => apply(removeCriterion(data, c.id), "Critère supprimé")}>×</button>
                    </div>
                  ))}
                  <div><button type="button" className="secondary sm" onClick={() => { const r = addCriterion(data, e.id, "Nouveau critère"); apply(r, "Critère ajouté : saisissez-le", r.ok ? `crit-${r.id}` : undefined); }}>+ Ajouter un critère</button></div>
                </div>
              );
            })}
          </section>
        </div>

        <aside className="sc-side" aria-label="Ce que donne le déroulé">
          <section className="card sc-box"><span className="lbl">Durée</span><div className="big">{hm(tot)}</div>
            <p className="meta">{acts.length === 0 ? "Aucune activité." : acts.some((a) => a.durationMin === null) ? `${acts.filter((a) => a.durationMin === null).length} activité(s) sans durée : le total est partiel.` : "Toutes les durées sont connues."}</p></section>
          <section className="card sc-box"><span className="lbl">Modalités</span>
            {mod && modSum > 0 ? (
              <>
                <div className="bar3" role="img" aria-label="Répartition des modalités">
                  <i style={{ width: `${(100 * mod.psa.P) / modSum}%`, background: "var(--accent)" }} /><i style={{ width: `${(100 * mod.psa.S) / modSum}%`, background: "#00B6A3" }} />
                  <i style={{ width: `${(100 * mod.psa.A) / modSum}%`, background: "#6CC5C0" }} /><i style={{ width: `${(100 * mod.psa.inconnu) / modSum}%`, background: "var(--rose-soft)" }} />
                </div>
                <p className="meta">Présentiel {hm(mod.psa.P)} · distance synchrone {hm(mod.psa.S)} · distance asynchrone {hm(mod.psa.A)} · à préciser {hm(mod.psa.inconnu)}</p>
              </>
            ) : <p className="meta">Renseignez durée et lieu des activités.</p>}</section>
          <section className="card sc-box"><span className="lbl">Formats des activités</span>
            <div className="bar3" role="img" aria-label="Répartition des formats">
              {(["apport", "groupe", "individuel", "situation", "inconnu"] as const).map((k) => <i key={k} style={{ width: `${tot ? (100 * (facts.fmt[k] ?? 0)) / tot : 0}%`, background: k === "inconnu" ? "var(--rose-soft)" : FORMAT_COLORS[k] }} />)}
            </div>
            <p className="meta">{ACTIVITY_FORMATS.map((f) => `${ACTIVITY_FORMAT_LABELS[f]} ${hm(facts.fmt[f] ?? 0)}`).join(" · ")} · à préciser {hm(facts.fmt["inconnu"] ?? 0)}</p></section>
          <section className="card sc-box"><span className="lbl">Couverture des objectifs</span>
            {objectives.length === 0 ? <p className="meta">Aucun objectif.</p> : objectives.map((o) => {
              const c = facts.cov.byObjective[o.id]!;
              return (<div key={o.id} className="sc-cov"><strong>{o.label}</strong>
                <span className={`chip ${c.activityIds.length ? "s-ok" : "s-missing"}`}>{c.activityIds.length ? "Activité" : "Sans activité"}</span>
                <span className={`chip ${c.assessmentIds.length ? "s-ok" : "s-missing"}`}>{c.assessmentIds.length ? "Évaluation" : "Sans évaluation"}</span>
                <span className={`chip ${c.criterionIds.length ? "s-ok" : "s-missing"}`}>{c.criterionIds.length ? "Critère" : "Sans critère"}</span></div>);
            })}</section>
          <section className="card sc-box"><span className="lbl">Ce que le déroulé apporte au programme</span>
            <ul className="ml">{mentions.map((m) => <li key={m.n}><span className={`chip s-${m.state}`}>{STATE_TEXT[m.state]}</span><span>{m.label}</span></li>)}</ul></section>
          <section className="card sc-box"><span className="lbl">À regarder</span>
            {alerts.length ? <ul className="al">{alerts.slice(0, 8).map((a, i) => <li key={i}>{a}</li>)}</ul> : <p className="meta">Rien à signaler.</p>}
            {alerts.length > 8 && <p className="meta">{alerts.length - 8} autre(s).</p>}
            <p className="meta">Ces conseils ne bloquent jamais le travail.</p></section>
        </aside>
      </div>
    </div>
  );
}
