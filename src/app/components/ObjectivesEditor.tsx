"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { BloomPicker } from "./BloomPicker";
import {
  addGrain, addObjective, adviseObjective, bloomLevelOf, computeCoverage, deleteGrain, deleteObjective, previewDeleteGrain, previewDeleteObjective,
  renameGrain, renameObjective, setGrainIndicativeDuration, setGrainObjective, setObjectiveNode, type OpResult, type ProjectData,
  objectiveLevel, smartObservations, successToCriterion, updateObjectiveDetails, SMART_KEYS,
} from "../../domain";
import { buildView, flatten } from "../../domain/mindmap/model";

export interface ObjectivesProps {
  data: ProjectData;
  onChange: (next: ProjectData, message: string, coalesce?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Objectif créé depuis la carte : sa zone de saisie reçoit le focus. */
  focusObjectiveId: string | null;
  onFocused: () => void;
}

const pct = (n: number, d: number) => (d === 0 ? "aucun objectif pour l'instant" : `${n} sur ${d}`);

/**
 * Objectifs et grains (F03). Liens explicites : objectif et compétences, grain et objectifs. Suggestions facultatives, expliquées, ignorables.
 * Aucune suppression en cascade : on détache après aperçu, et tout reste annulable.
 */
export function ObjectivesEditor({ data, onChange, onUndo, onRedo, canUndo, canRedo, focusObjectiveId, onFocused }: ObjectivesProps) {
  const [newLabel, setNewLabel] = useState("");
  const [newLevel, setNewLevel] = useState<{ label: string; level: number } | null>(null); // niveau choisi dans la taxonomie pour l'objectif à créer
  const [newNode, setNewNode] = useState("");
  const [newGrain, setNewGrain] = useState("");
  const [newGrainObjective, setNewGrainObjective] = useState("");
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const [delObj, setDelObj] = useState<string | null>(null);
  const [delGrain, setDelGrain] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"objectifs" | "grains">("objectifs");
  const [open, setOpen] = useState<string | null>(null);
  const [picker, setPicker] = useState<{ mode: "new" } | { mode: "edit"; id: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const cov = useMemo(() => computeCoverage(data), [data]);
  const nodes = useMemo(() => flatten(buildView(data).roots), [data]);
  const nodeLabel = (id: string) => data.entities.nodes.find((n) => n.id === id)?.label ?? id;
  const objLabel = (id: string) => data.entities.objectives.find((o) => o.id === id)?.label ?? id;
  const n = data.entities.objectives.length;

  useEffect(() => {
    if (!focusObjectiveId) return;
    if (tab !== "objectifs" || open !== focusObjectiveId) { setTab("objectifs"); setOpen(focusObjectiveId); return; } // la ligne s'ouvre, puis la saisie reçoit le focus
    const input = root.current?.querySelector<HTMLInputElement>(`#obj-label-${CSS.escape(focusObjectiveId)}`);
    if (!input) return;
    input.focus(); input.select(); input.scrollIntoView({ block: "center" });
    onFocused();
  }, [focusObjectiveId, data, onFocused, tab, open]);

  function apply(r: OpResult, message: string, coalesce = false) {
    if (r.ok) { onChange(r.data, message, coalesce); setNotice(message); } else setNotice(r.reason);
  }

  function create(e: React.FormEvent) {
    e.preventDefault();
    if (!newLabel.trim()) { setNotice("Saisissez l'intitulé de l'objectif."); return; }
    const r0 = addObjective(data, newLabel, newNode ? [newNode] : []);
    // le niveau choisi dans la taxonomie n'est gardé que si l'intitulé n'a pas été changé depuis
    const r = r0.ok && newLevel && newLevel.label === newLabel.trim() ? { ...updateObjectiveDetails(r0.data, r0.id!, { bloomLevel: newLevel.level }), id: r0.id } : r0;
    apply(r, `Objectif ajouté : ${newLabel.trim()}`);
    if (r.ok) { setNewLabel(""); setNewNode(""); setNewLevel(null); setOpen(r0.ok ? r0.id ?? null : null); }
  }
  function createGrain(e: React.FormEvent) {
    e.preventDefault();
    if (!newGrain.trim()) { setNotice("Saisissez l'intitulé du grain."); return; }
    const r = addGrain(data, newGrain, newGrainObjective ? [newGrainObjective] : []);
    apply(r, `Grain ajouté : ${newGrain.trim()}`);
    if (r.ok) { setNewGrain(""); setNewGrainObjective(""); }
  }
  function split(objectiveId: string, parts: string[]) {
    const src = data.entities.objectives.find((o) => o.id === objectiveId);
    if (!src) return;
    let cur = data;
    for (const p of parts) { const r = addObjective(cur, p, src.nodeIds); if (!r.ok) { setNotice(r.reason); return; } cur = r.data; }
    onChange(cur, `${parts.length} objectifs créés. L'objectif d'origine est conservé : supprimez-le si vous n'en avez plus besoin.`);
    setNotice(`${parts.length} objectifs créés. L'objectif d'origine est conservé : supprimez-le si vous n'en avez plus besoin.`);
  }

  const delPreview = delObj ? previewDeleteObjective(data, delObj) : null;
  const grainPreview = delGrain ? previewDeleteGrain(data, delGrain) : null;

  return (
    <div className="objs" ref={root}>
      <div role="status" aria-live="polite" className="mapnotice">{notice}</div>

      <p className="meta">
        Un objectif décrit ce que l'apprenant saura faire, de façon observable. Il peut dépendre de plusieurs compétences de la carte, et plusieurs grains peuvent le servir.
        Couverture prévue : {n} objectif(s) ; avec activité : {pct(cov.activities.numerator, cov.activities.denominator)} ; avec évaluation : {pct(cov.assessments.numerator, cov.assessments.denominator)}.
        Un lien prévu ne dit rien de l'acquisition réelle.
      </p>

      <div className="tools">
        <button type="button" className="secondary sm" disabled={!canUndo} onClick={onUndo}>Annuler</button>
        <button type="button" className="secondary sm" disabled={!canRedo} onClick={onRedo}>Rétablir</button>
      </div>

      <div className="seg" role="tablist" aria-label="Objectifs ou grains">
        <button type="button" role="tab" aria-selected={tab === "objectifs"} onClick={() => setTab("objectifs")}>Objectifs ({n})</button>
        <button type="button" role="tab" aria-selected={tab === "grains"} onClick={() => setTab("grains")}>Grains ({data.entities.grains.length})</button>
      </div>

      {tab === "objectifs" && <>
      <form onSubmit={create} className="newobj">
        <label className="f">Nouvel objectif
          <input type="text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} autoComplete="off" placeholder="Commencez par un verbe d'action : Identifier, Reformuler, Rédiger…" />
          <span><button type="button" className="secondary sm" onClick={() => setPicker({ mode: "new" })}>Choisir un verbe (taxonomie de Bloom)</button></span>
        </label>
        <label className="f">Compétence liée <span className="hint">Facultatif</span>
          <select value={newNode} onChange={(e) => setNewNode(e.target.value)}>
            <option value="">Aucune pour l'instant</option>
            {nodes.map((x) => <option key={x.id} value={x.id}>{"  ".repeat(x.depth)}{x.label}</option>)}
          </select>
        </label>
        <div><button type="submit">Ajouter l'objectif</button></div>
      </form>

      {n === 0 ? (
        <p className="meta">Aucun objectif pour l'instant. Vous pouvez aussi en créer un depuis la carte : sélectionnez une compétence puis « Ajouter un objectif ».</p>
      ) : (
        <ul className="plain objrows">
          {data.entities.objectives.map((o) => {
            const c = cov.byObjective[o.id];
            const grains = data.entities.grains.filter((g) => g.objectiveIds.includes(o.id));
            const advices = adviseObjective(o.label).filter((a) => !dismissed.has(`${o.id}:${a.code}`));
            const free = nodes.filter((x) => !o.nodeIds.includes(x.id));
            const isOpen = open === o.id;
            const covered = o.nodeIds.length > 0 && (c?.activityIds.length ?? 0) > 0 && (c?.assessmentIds.length ?? 0) > 0 && adviseObjective(o.label).length === 0;
            return (
              <li key={o.id} className="objrow objcard" data-objective={o.id} data-label={o.label} data-open={isOpen}>
                <button type="button" className="objhead" aria-expanded={isOpen} aria-controls={`obj-detail-${o.id}`} onClick={() => setOpen(isOpen ? null : o.id)}>
                  <span><span className="t">{o.label}</span><span className="sub">{o.nodeIds.length ? o.nodeIds.map(nodeLabel).join(", ") : "Aucune compétence liée"}</span></span>
                  <span className="badges">{(() => { const b = objectiveLevel(o); return b ? <span className="badge">Marche {b.level} · {b.name}</span> : null; })()}<span className="badge">{c?.activityIds.length ?? 0} activité(s)</span><span className="badge">{c?.assessmentIds.length ?? 0} évaluation(s)</span></span>
                  <span className={covered ? "pillok" : "pillwatch"}>{covered ? "Couvert" : "À regarder"}</span>
                  <svg className="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                {isOpen && <div className="objdetail" id={`obj-detail-${o.id}`}>
                <label className="f">Intitulé de l'objectif
                  <input id={`obj-label-${o.id}`} key={o.label} type="text" defaultValue={o.label} autoComplete="off"
                    onBlur={(e) => { if (e.currentTarget.value.trim() && e.currentTarget.value.trim() !== o.label) apply(renameObjective(data, o.id, e.currentTarget.value), `Objectif renommé : ${e.currentTarget.value.trim()}`, focusObjectiveId === o.id); }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                  <span><button type="button" className="secondary sm" onClick={() => setPicker({ mode: "edit", id: o.id })}>Choisir un verbe (taxonomie de Bloom)</button></span>
                </label>

                <ObjectiveDetails data={data} o={o} apply={apply} />

                <div>
                  <strong>Compétences liées</strong>
                  {o.nodeIds.length === 0 ? <span className="meta"> Aucune : l'objectif n'est rattaché à rien sur la carte.</span> : (
                    <ul className="chips">{o.nodeIds.map((id) => (
                      <li key={id}>{nodeLabel(id)} <button type="button" className="secondary sm" aria-label={`Délier la compétence « ${nodeLabel(id)} » de l'objectif « ${o.label} »`} onClick={() => apply(setObjectiveNode(data, o.id, id, false), `Compétence déliée : ${nodeLabel(id)}`)}>Délier</button></li>
                    ))}</ul>
                  )}
                  {free.length > 0 && (
                    <label className="f inline">Lier à une compétence
                      <select value="" aria-label={`Lier l'objectif « ${o.label} » à une compétence`} onChange={(e) => { if (e.target.value) apply(setObjectiveNode(data, o.id, e.target.value, true), `Compétence liée : ${nodeLabel(e.target.value)}`); }}>
                        <option value="">Choisir…</option>
                        {free.map((x) => <option key={x.id} value={x.id}>{"  ".repeat(x.depth)}{x.label}</option>)}
                      </select>
                    </label>
                  )}
                </div>

                <p className="meta">Couverture prévue : {c?.activityIds.length ?? 0} activité(s), {c?.assessmentIds.length ?? 0} évaluation(s), {c?.criterionIds.length ?? 0} critère(s). Grains : {grains.length === 0 ? "aucun" : grains.map((g) => g.title ?? g.id).join(", ")}.</p>

                {advices.length > 0 && (
                  <ul className="advice" aria-label={`Suggestions pour l'objectif « ${o.label} »`}>
                    {advices.map((a) => (
                      <li key={a.code}>
                        <p><strong>Suggestion :</strong> {a.message}</p>
                        <details><summary>Pourquoi cette suggestion ?</summary><p>{a.reason}</p>{a.verbs && <p>Pistes de verbes d'action : {a.verbs.join(", ")}.</p>}</details>
                        <div className="row">
                          {a.code === "OBJECTIF_VAGUE" && <button type="button" className="secondary sm" onClick={() => setPicker({ mode: "edit", id: o.id })}>Choisir un verbe d'action</button>}
                          {a.split && <button type="button" className="secondary sm" onClick={() => split(o.id, a.split!)}>Créer {a.split.length} objectifs séparés</button>}
                          <button type="button" className="secondary sm" onClick={() => setDismissed((s) => new Set([...s, `${o.id}:${a.code}`]))}>Ignorer cette suggestion</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="row"><button type="button" className="secondary sm" onClick={() => (previewDeleteObjective(data, o.id).hasDependents ? setDelObj(o.id) : apply(deleteObjective(data, o.id), `Objectif supprimé : ${o.label}. Vous pouvez annuler.`))}>Supprimer l'objectif</button></div>
                </div>}
              </li>
            );
          })}
        </ul>
      )}

      </>}

      {tab === "grains" && <>
      <h3>Grains d'apprentissage</h3>
      <p className="meta">Un grain est un élément d'apprentissage réutilisable. Il peut servir plusieurs objectifs ; sa durée indicative n'est jamais ajoutée à celle des activités.</p>
      <form onSubmit={createGrain} className="newobj">
        <label className="f">Nouveau grain
          <input type="text" value={newGrain} onChange={(e) => setNewGrain(e.target.value)} autoComplete="off" />
        </label>
        <label className="f">Objectif servi <span className="hint">Facultatif</span>
          <select value={newGrainObjective} onChange={(e) => setNewGrainObjective(e.target.value)}>
            <option value="">Aucun pour l'instant</option>
            {data.entities.objectives.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
        <div><button type="submit" className="secondary">Ajouter le grain</button></div>
      </form>
      {data.entities.grains.length === 0 ? <p className="meta">Aucun grain pour l'instant.</p> : (
        <ul className="plain">
          {data.entities.grains.map((g) => {
            const label = g.title ?? g.id;
            const free = data.entities.objectives.filter((o) => !g.objectiveIds.includes(o.id));
            return (
              <li key={g.id} className="proj graincard" data-grain={g.id}>
                <label className="f">Intitulé du grain
                  <input key={label} type="text" defaultValue={g.title ?? ""} autoComplete="off" placeholder="Sans titre"
                    onBlur={(e) => { if (e.currentTarget.value.trim() && e.currentTarget.value.trim() !== g.title) apply(renameGrain(data, g.id, e.currentTarget.value), `Grain renommé : ${e.currentTarget.value.trim()}`); }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                </label>
                <div>
                  <strong>Objectifs servis</strong>
                  {g.objectiveIds.length === 0 ? <span className="meta"> Aucun : à relier ou à supprimer.</span> : (
                    <ul className="chips">{g.objectiveIds.map((id) => (
                      <li key={id}>{objLabel(id)} <button type="button" className="secondary sm" aria-label={`Délier l'objectif « ${objLabel(id)} » du grain « ${label} »`} onClick={() => apply(setGrainObjective(data, g.id, id, false), `Objectif délié du grain : ${objLabel(id)}`)}>Délier</button></li>
                    ))}</ul>
                  )}
                  {free.length > 0 && (
                    <label className="f inline">Lier à un objectif
                      <select value="" aria-label={`Lier le grain « ${label} » à un objectif`} onChange={(e) => { if (e.target.value) apply(setGrainObjective(data, g.id, e.target.value, true), `Objectif lié au grain : ${objLabel(e.target.value)}`); }}>
                        <option value="">Choisir…</option>
                        {free.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                  )}
                </div>
                <label className="f inline">Durée indicative (minutes) <span className="hint">Facultatif, jamais additionnée aux activités</span>
                  <input key={String(g.indicativeDurationMin ?? "")} type="text" inputMode="numeric" defaultValue={g.indicativeDurationMin ?? ""} style={{ maxWidth: 120 }}
                    onBlur={(e) => {
                      const raw = e.currentTarget.value.trim();
                      const v = raw === "" ? null : Number(raw);
                      if (v === (g.indicativeDurationMin ?? null)) return;
                      apply(setGrainIndicativeDuration(data, g.id, v as number | null), v === null ? "Durée indicative effacée" : `Durée indicative : ${v} min`);
                    }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                </label>
                <div className="row"><button type="button" className="secondary sm" onClick={() => (previewDeleteGrain(data, g.id).hasDependents ? setDelGrain(g.id) : apply(deleteGrain(data, g.id), `Grain supprimé : ${label}. Vous pouvez annuler.`))}>Supprimer le grain</button></div>
              </li>
            );
          })}
        </ul>
      )}

      </>}

      <BloomPicker open={picker !== null} onClose={() => setPicker(null)}
        initialLabel={picker?.mode === "edit" ? (data.entities.objectives.find((x) => x.id === picker.id)?.label ?? "") : newLabel}
        onUse={(label, level) => {
          const p = picker; setPicker(null);
          if (!p) return;
          if (p.mode === "new") { setNewLabel(label); setNewLevel({ label: label.trim(), level }); setNotice("Intitulé complété : vérifiez-le puis ajoutez l'objectif."); }
          else {
            // le niveau choisi dans la taxonomie est enregistré avec l'intitulé (une seule étape d'annulation)
            const r = renameObjective(data, p.id, label);
            apply(r.ok ? updateObjectiveDetails(r.data, p.id, { bloomLevel: level }) : r, `Objectif reformulé : ${label}`);
          }
        }} />

      <ConfirmDialog open={delObj !== null} title="Supprimer cet objectif ?" onCancel={() => setDelObj(null)}
        actions={[
          { label: "Supprimer l'objectif", onClick: () => { const id = delObj; setDelObj(null); if (id) apply(deleteObjective(data, id, { confirmed: true }), `Objectif supprimé : ${objLabel(id)}. Vous pouvez annuler.`); } },
          { label: "Annuler", secondary: true, onClick: () => setDelObj(null) },
        ]}>
        {delPreview && (
          <p>« {objLabel(delPreview.objectiveId)} » est utilisé par {delPreview.grainIds.length} grain(s), {delPreview.activityIds.length} activité(s), {delPreview.assessmentIds.length} évaluation(s) et {delPreview.adaptationIds.length} adaptation(s).
            Ces éléments sont détachés de l'objectif, jamais supprimés. Vous pourrez annuler.</p>
        )}
      </ConfirmDialog>
      <ConfirmDialog open={delGrain !== null} title="Supprimer ce grain ?" onCancel={() => setDelGrain(null)}
        actions={[
          { label: "Supprimer le grain", onClick: () => { const id = delGrain; setDelGrain(null); if (id) apply(deleteGrain(data, id, { confirmed: true }), "Grain supprimé. Vous pouvez annuler."); } },
          { label: "Annuler", secondary: true, onClick: () => setDelGrain(null) },
        ]}>
        {grainPreview && <p>Ce grain est utilisé par {grainPreview.sequenceIds.length} séquence(s). Elles sont conservées, sans ce grain. Vous pourrez annuler.</p>}
      </ConfirmDialog>
    </div>
  );
}

/**
 * Précisions d'un objectif (G2-25) : niveau de Bloom, conditions, critère de réussite, vérification SMART cochée par le concepteur
 * (l'atelier affiche ce qu'il constate, sans cocher à sa place), phrase complète en aperçu, critère d'évaluation créé sur demande.
 */
function ObjectiveDetails({ data, o, apply }: { data: ProjectData; o: ProjectData["entities"]["objectives"][number]; apply: (r: OpResult, message: string, coalesce?: boolean) => void }) {
  const lv = objectiveLevel(o);
  const obs = smartObservations(data, o);
  const LV = ["Se souvenir", "Comprendre", "Appliquer", "Analyser", "Évaluer", "Créer"];
  const lower = o.label.charAt(0).toLowerCase() + o.label.slice(1);
  return (
    <div className="objdetails">
      <div>
        <strong id={`lv-${o.id}`}>Niveau de la taxonomie de Bloom</strong>
        <span className="meta"> {lv ? (lv.chosen ? "choisi par vous" : "proposé d'après le verbe") : "verbe absent de la liste : choisissez le niveau visé"}</span>
        <div className="lvpick" role="group" aria-labelledby={`lv-${o.id}`}>
          {LV.map((n, i) => (
            <button key={n} type="button" className="secondary" aria-pressed={lv?.level === i + 1} onClick={() => apply(updateObjectiveDetails(data, o.id, { bloomLevel: lv?.chosen && lv.level === i + 1 ? null : i + 1 }), `Niveau de Bloom : ${i + 1} · ${n}`)}>{i + 1} · {n}</button>
          ))}
        </div>
      </div>
      <label className="f">Dans quelles conditions ?<span className="hint">Ce dont la personne dispose ou le cadre : « à partir de… », « avec… », « sans… ».</span>
        <textarea id={`obj-cond-${o.id}`} key={`c${o.conditions ?? ""}`} rows={2} defaultValue={o.conditions ?? ""}
          onBlur={(e) => { if (e.currentTarget.value.trim() !== (o.conditions ?? "")) apply(updateObjectiveDetails(data, o.id, { conditions: e.currentTarget.value }), "Conditions enregistrées."); }} />
      </label>
      <label className="f">Critère de réussite<span className="hint">Comment saura-t-on que l'objectif est atteint ? Un seuil ou une qualité observable.</span>
        <textarea id={`obj-crit-${o.id}`} key={`s${o.successCriterion ?? ""}`} rows={2} defaultValue={o.successCriterion ?? ""}
          onBlur={(e) => { if (e.currentTarget.value.trim() !== (o.successCriterion ?? "")) apply(updateObjectiveDetails(data, o.id, { successCriterion: e.currentTarget.value }), "Critère de réussite enregistré."); }} />
      </label>
      <fieldset className="smartck">
        <legend>Vérification SMART <span className="meta">(cochée par vous ; l'atelier indique ce qu'il constate)</span></legend>
        {SMART_KEYS.map((k) => (
          <label key={k.key} className="smartitem">
            <input type="checkbox" checked={o.smart?.[k.key] === true} onChange={(e) => apply(updateObjectiveDetails(data, o.id, { smart: { [k.key]: e.target.checked } }), `${k.name} : ${e.target.checked ? "coché" : "décoché"}`)} />
            <span><b>{k.name}</b> {k.hint}{obs[k.key] && <span className="meta"><br />Constat : {obs[k.key]}</span>}</span>
          </label>
        ))}
      </fieldset>
      <p className="objsentence" aria-live="polite">{o.conditions ? `${o.conditions}, l'apprenant sera capable de ` : "L'apprenant sera capable de "}<b>{lower}</b>{o.successCriterion ? `. Critère de réussite : ${o.successCriterion}.` : "."}</p>
      <div className="row">
        <button type="button" className="secondary sm" disabled={!o.successCriterion} onClick={() => { const r = successToCriterion(data, o.id); apply(r, r.ok ? (r.created ? "Critère d'évaluation créé dans une nouvelle évaluation reliée à cet objectif (espace Activités)." : "Critère d'évaluation ajouté à l'évaluation de cet objectif (espace Activités).") : r.reason); }}>Créer le critère d'évaluation correspondant</button>
      </div>
    </div>
  );
}
