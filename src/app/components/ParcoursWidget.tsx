"use client";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { stepExample, type StepKey } from "../lib/example";

export interface ParcoursStep { key: StepKey; label: string; hint: string; done: boolean }

/**
 * Parcours en bas à droite, présent dans tous les espaces : les étapes se cochent et se barrent au fur et à mesure, la prochaine est mise en avant,
 * chaque étape renvoie à son espace et montre un exemple à tout moment. Pastille réduite par défaut ; ouvert à l'arrivée sur un nouveau projet.
 */
export function ParcoursWidget({ steps, open, onToggle, onGo, onHide }: { steps: ParcoursStep[]; open: boolean; onToggle: () => void; onGo: (k: StepKey) => void; onHide: () => void }) {
  const [ex, setEx] = useState<StepKey | null>(null);
  const done = steps.filter((s) => s.done).length;
  const current = steps.findIndex((s) => !s.done);
  const example = ex ? stepExample(ex) : null;
  return (
    <aside className={`parcours${open ? " is-open" : ""}`} aria-label="Parcours du projet" data-open={open}>
      {open && (
        <div className="pc-panel" id="pc-panel">
          <div className="pc-head">
            <h2 id="pc-title">Votre parcours</h2>
            <button type="button" className="secondary sm" onClick={onToggle} aria-label="Réduire le parcours">Réduire</button>
          </div>
          <p className="meta" aria-live="polite">{done} étape(s) sur {steps.length}{current >= 0 ? ". La suivante est en vert." : ". Parcours terminé."}</p>
          <div className="pc-track" aria-hidden="true"><i style={{ width: `${(100 * done) / steps.length}%` }} /></div>
          <ol className="pc-steps" aria-labelledby="pc-title">
            {steps.map((s, i) => (
              <li key={s.key} data-state={s.done ? "done" : i === current ? "now" : "todo"}>
                <span className="pc-mark" aria-hidden="true">{s.done ? "✓" : i + 1}</span>
                <div>
                  <button type="button" className="pc-go" onClick={() => onGo(s.key)} aria-current={i === current ? "step" : undefined}>
                    <span className="pc-label">{s.label}</span>
                    <span className="sr">{s.done ? " (faite)" : i === current ? " (à faire maintenant)" : ""}</span>
                  </button>
                  <span className="pc-hint">{s.hint}</span>
                  <button type="button" className="pc-ex" onClick={() => setEx(s.key)}>Voir un exemple</button>
                </div>
              </li>
            ))}
          </ol>
          <div className="pc-foot">
            {current >= 0 && <button type="button" onClick={() => onGo(steps[current]!.key)}>Continuer : {steps[current]!.label}</button>}
            <button type="button" className="secondary sm" onClick={onHide}>Masquer le parcours</button>
          </div>
        </div>
      )}
      <button type="button" className="pc-pill" onClick={onToggle} aria-expanded={open} aria-controls="pc-panel">
        <span className="pc-ring" style={{ ["--p" as string]: `${(100 * done) / steps.length}%` }} aria-hidden="true">{done}</span>
        <span>Parcours : {done} sur {steps.length}</span>
      </button>
      <ConfirmDialog open={ex !== null} title={example?.title ?? ""} onCancel={() => setEx(null)}
        actions={[{ label: "Fermer", secondary: true, onClick: () => setEx(null) }]}>
        {example && (<><ul className="plain">{example.lines.map((l) => <li key={l}>{l}</li>)}</ul><p className="meta">{example.note}</p><p className="meta">Exemple tiré de « Gérer un désaccord professionnel ». Il n'est pas ajouté à votre projet.</p></>)}
      </ConfirmDialog>
    </aside>
  );
}
