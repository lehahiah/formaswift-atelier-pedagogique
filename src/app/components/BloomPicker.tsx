"use client";
import { useEffect, useRef, useState } from "react";
import { composeObjective, findVerb, isObservableVerb, splitObjective } from "../../domain";
import { BLOOM_LEVELS, SMART_HINTS, verbGuide } from "../../domain/bloomGuide";
import { burst } from "../lib/fx";

/**
 * Choix du verbe d'action d'un objectif avec la taxonomie de Bloom (G2-24) : aide au choix en langage courant, escalier des six marches,
 * verbes avec bulles d'explication, construction de la phrase de l'objectif. Fenêtre modale native (Échap ferme, le focus est piégé).
 * Le résultat est un intitulé d'objectif : rien n'est écrit dans le projet tant que la personne n'a pas validé.
 */
export function BloomPicker({ open, initialLabel, onUse, onClose }: { open: boolean; initialLabel: string; onUse: (label: string, level: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [level, setLevel] = useState(2);
  const [suggested, setSuggested] = useState<number | null>(null);
  const [verb, setVerb] = useState<string | null>(null);
  const [complement, setComplement] = useState("");
  const [custom, setCustom] = useState("");
  const [customMsg, setCustomMsg] = useState<{ kind: "soft" | "warn"; text: string } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      // départ : le verbe d'ouverture de l'intitulé s'il est dans la liste ; sinon tout l'intitulé devient le complément
      const { verb: v, rest } = splitObjective(initialLabel);
      const known = initialLabel.trim() ? findVerb(v) : null;
      setVerb(known ? known.verb : null);
      setLevel(known ? known.level : 2);
      setComplement(initialLabel.trim() === "" ? "" : known ? rest : isObservableVerb(v) ? initialLabel.trim() : rest);
      setSuggested(null); setCustom(""); setCustomMsg(null);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open, initialLabel]);

  const lv = BLOOM_LEVELS[level - 1]!;
  const entry = verb ? verbGuide(verb) : null;
  const observable = verb ? isObservableVerb(verb) : false;
  const label = verb ? composeObjective(verb, complement) : "";
  const canUse = Boolean(verb && observable && complement.trim());

  function useCustom() {
    const x = custom.trim().toLowerCase();
    if (!x) { setCustomMsg({ kind: "warn", text: "Saisissez un verbe." }); return; }
    const known = findVerb(x);
    if (!isObservableVerb(x)) { setVerb(x); setCustomMsg({ kind: "warn", text: `Verbe peu observable : on ne peut pas voir « ${x} ». Essayez un verbe de la marche 2 (expliquer, reformuler) ou plus haut.` }); }
    else if (known) { setLevel(known.level); setVerb(known.verb); setCustomMsg({ kind: "soft", text: `Ce verbe est dans la liste : marche ${known.level} (${BLOOM_LEVELS[known.level - 1]!.name}).` }); }
    else { setVerb(x); setCustomMsg({ kind: "soft", text: `Verbe ajouté. Il n'est pas dans la liste : vérifiez qu'il correspond à la marche « ${lv.name} » et qu'on peut observer le résultat.` }); }
  }

  return (
    <dialog ref={ref} className="bloom" aria-labelledby="bl-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="bl-top">
        <div>
          <span className="lbl">Objectifs et grains</span>
          <h2 id="bl-title">Choisir le verbe d'action de votre objectif</h2>
          <p className="meta">Un bon verbe décrit ce que l'apprenant saura <strong>faire</strong>, de façon observable. Choisissez la marche qui correspond à la difficulté visée, puis un verbe.</p>
        </div>
        <button type="button" className="secondary sm" onClick={onClose} aria-label="Fermer sans rien changer">Fermer</button>
      </div>

      <section className="bl-help" aria-labelledby="bl-hq">
        <h3 id="bl-hq">Besoin d'aide pour choisir la marche ? À la fin de la formation, la personne doit…</h3>
        <div className="bl-opts" role="group" aria-labelledby="bl-hq">
          {BLOOM_LEVELS.map((l) => (
            <button key={l.level} type="button" aria-pressed={suggested === l.level}
              onClick={() => { setSuggested(l.level); setLevel(l.level); setVerb(null); setCustomMsg(null); }}>{l.pick}</button>
          ))}
        </div>
        <p className="meta" role="status" aria-live="polite">{suggested ? `Marche conseillée : ${BLOOM_LEVELS[suggested - 1]!.name}. ${BLOOM_LEVELS[suggested - 1]!.ask}` : "Cliquez la phrase qui ressemble le plus à votre intention : la marche conseillée se met en évidence."}</p>
      </section>

      <div className="bl-cols">
        <section aria-labelledby="bl-hs">
          <h3 id="bl-hs">Les six marches de Bloom</h3>
          <div className="bl-stairs" role="group" aria-labelledby="bl-hs">
            {BLOOM_LEVELS.map((l) => (
              <button key={l.level} type="button" className={`bl-step bl-l${l.level}${suggested === l.level ? " is-sugg" : ""}`} aria-pressed={level === l.level}
                style={{ ["--i" as string]: l.level - 1 }} onClick={() => { setLevel(l.level); setVerb(null); setCustomMsg(null); }}>
                <span className="n">{l.level}</span>
                <span><b>{l.name}</b><small>{l.definition}</small></span>
                {suggested === l.level && <span className="rec">Conseillée</span>}
              </button>
            ))}
          </div>
          <div className="bl-scale"><span>Plus simple</span><span>Plus complexe</span></div>
        </section>

        <section aria-labelledby="bl-hv">
          <span className="lbl">Marche {lv.level} sur 6</span>
          <h3 id="bl-hv" className="bl-h">{lv.name}</h3>
          <p className="meta">{lv.definition}</p>
          <div className="bl-verbs" role="group" aria-label={`Verbes de la marche ${lv.name}`}>
            {lv.verbs.map((v) => (
              <span key={v.verb} className="vw">
                <button type="button" className="verb" aria-pressed={verb === v.verb} aria-describedby={`bl-t-${v.verb.replace(/\W/g, "_")}`} onClick={() => { setVerb(v.verb); setCustomMsg(null); }}>{v.verb}</button>
                <span className="tip" role="tooltip" id={`bl-t-${v.verb.replace(/\W/g, "_")}`}><b>{v.verb}</b>{v.gloss}</span>
              </span>
            ))}
          </div>
          <div className="bl-custom">
            <label htmlFor="bl-cv" className="lbl">Un autre verbe</label>
            <div className="row">
              <input id="bl-cv" type="text" value={custom} onChange={(e) => setCustom(e.target.value)} autoComplete="off" placeholder="Ex. : négocier, auditer"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); useCustom(); } }} />
              <button type="button" className="secondary sm" onClick={useCustom}>Utiliser ce verbe</button>
            </div>
            {customMsg && <p className={`bl-msg ${customMsg.kind}`} role="status">{customMsg.text}</p>}
          </div>
          {verb && (
            <div className="bl-detail">
              <h4>« {verb} »</h4>
              {entry ? (
                <dl className="bl-kv">
                  <dt>Ce que ça veut dire</dt><dd>{entry.gloss}</dd>
                  <dt>Exemple</dt><dd>{entry.example}</dd>
                  <dt>Preuve observable</dt><dd>{BLOOM_LEVELS[entry.level - 1]!.proof}</dd>
                </dl>
              ) : <p className="meta">Verbe personnalisé. Vérifiez qu'on peut observer le résultat.</p>}
              <p className="bl-msg soft"><strong>Si vous hésitez.</strong> {(entry ? BLOOM_LEVELS[entry.level - 1]! : lv).hesitation}</p>
            </div>
          )}
        </section>
      </div>

      <section className="bl-build" aria-labelledby="bl-hb">
        <h3 id="bl-hb">Votre objectif</h3>
        <label className="f">Ce que l'apprenant fait (complément du verbe)
          <span className="hint">L'objet de l'action, précis : « les faits d'un désaccord », « un compte rendu de réunion ».</span>
          <input id="bl-compl" type="text" value={complement} onChange={(e) => setComplement(e.target.value)} autoComplete="off" />
        </label>
        <p className="bl-prev" aria-live="polite">
          {verb ? <>À l'issue de la formation, l'apprenant sera capable de <span className="vb">{verb}</span> {complement.trim() || "…(complément à saisir)"}.</> : "Choisissez un verbe pour voir la phrase de votre objectif."}
        </p>
        <ul className="bl-checks">
          <li><span className={`bl-pill${verb && observable ? "" : " todo"}`}>{verb && observable ? "Fait" : "À faire"}</span>{verb ? (observable ? "Le verbe décrit une action observable" : "Ce verbe n'est pas observable : choisissez-en un autre") : "Choisir un verbe"}</li>
          <li><span className={`bl-pill${complement.trim() ? "" : " todo"}`}>{complement.trim() ? "Fait" : "À faire"}</span>{complement.trim() ? "Le complément précise l'objet de l'action" : "Préciser ce que l'apprenant fait"}</li>
        </ul>
        <details className="bl-smart">
          <summary>Pour aller plus loin : les cinq critères SMART (aide-mémoire)</summary>
          <p className="meta">Après avoir choisi le verbe, complétez la fiche de l'objectif : conditions, critère de réussite et vérification SMART y sont enregistrés.</p>
          <dl className="bl-kv">
            {SMART_HINTS.map((s) => (<div key={s.key} style={{ display: "contents" }}><dt>{s.name}</dt><dd>{s.description}. <span className="meta">{s.example}</span></dd></div>))}
          </dl>
        </details>
        <div className="row">
          <button type="button" disabled={!canUse} onClick={(e) => { burst(e.clientX, e.clientY); onUse(label, level); }}>Utiliser cet objectif</button>
          <button type="button" className="secondary" onClick={onClose}>Annuler</button>
        </div>
      </section>
      <p className="meta">Niveaux : taxonomie révisée (Anderson et Krathwohl, 2001), adaptée par FormaSwift. Listes de verbes et exemples provisoires, à comparer avec les sources indiquées avant de les figer.</p>
    </dialog>
  );
}
