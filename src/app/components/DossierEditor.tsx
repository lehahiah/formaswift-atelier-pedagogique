"use client";
import { useEffect, useMemo, useState } from "react";
import { CopyAllButton, CopyToast, useDocumentCopy } from "./DocumentCopy";
import { createPortal } from "react-dom";
import { DOSSIER_LABEL, documentBlocks, type AdaptationInfo, type Audience, type Organization, type ProjectData } from "../../domain";
import { ProgrammeDocument } from "./ProgrammeDocument";
import { exportProgrammeWord } from "../lib/word";
import { printEstablishedBy } from "../lib/print";

const WHAT: Record<Audience, string> = {
  concepteur: "Pour vous et votre équipe : fiche, objectifs, carte, progression, déroulé, ressources, évaluations, avec les alertes de conception et la note interne.",
  apprenant: "Pour les personnes formées : ce qu'elles sauront faire, la carte, le déroulé et les évaluations. Ni la note interne ni les alertes de conception n'y figurent.",
};

/**
 * Dossier de conception pédagogique (G2-18) : le même instantané du projet, en deux versions, avec la carte des compétences et sa version textuelle.
 * Aperçu à l'écran, Word (carte en image avec texte alternatif) et PDF par impression.
 */
export function DossierEditor({ data, org, adaptation }: { data: ProjectData; org: Organization; adaptation?: AdaptationInfo | undefined }) {
  const [audience, setAudience] = useState<Audience>("concepteur");
  const [mounted, setMounted] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setMounted(true), []);
  const blocks = useMemo(() => documentBlocks(data, org, audience, undefined, adaptation), [data, org, audience, adaptation]);
  const copy = useDocumentCopy(blocks);
  const empty = data.entities.nodes.length === 0 && data.entities.activities.length === 0 && data.entities.objectives.length === 0;

  async function word() {
    setBusy(true);
    try { const name = await exportProgrammeWord(data, org, audience, false, adaptation); setNote(`Fichier Word produit : ${name}.`); }
    catch (e) { setNote(`Le fichier Word n'a pas pu être produit : ${(e as Error).message}`); }
    finally { setBusy(false); }
  }
  function print() {
    document.body.classList.add("printing-dossier");
    setNote("Impression du dossier : dans la fenêtre d'impression, choisissez « Enregistrer au format PDF ».");
    const clear = printEstablishedBy(org);
    const done = () => { document.body.classList.remove("printing-dossier"); clear(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  }

  return (
    <div className="prog">
      <p className="meta">Le dossier est produit à partir de votre projet : rien n'est ressaisi. Ce qui n'est pas renseigné y apparaît « Non renseigné ».</p>
      <div className="seg" role="tablist" aria-label="Version du dossier">
        {(["concepteur", "apprenant"] as const).map((a) => (
          <button key={a} type="button" role="tab" aria-selected={audience === a} onClick={() => setAudience(a)}>{DOSSIER_LABEL[a]}</button>
        ))}
      </div>
      <p className="meta">{WHAT[audience]}</p>
      <div className="row">
        <button type="button" disabled={busy || empty} onClick={() => void word()}>Exporter le dossier (Word)</button>
        <button type="button" className="secondary" disabled={empty} onClick={print}>Imprimer le dossier (PDF)</button>
        <CopyAllButton disabled={empty} onClick={() => void copy.copyAll()} />
      </div>
      <p className="meta" role="status" aria-live="polite">{note || (empty ? "Le projet est encore vide : ajoutez une carte, des objectifs ou un déroulé." : "")}</p>
      <div className="prog-view dossier-view"><div className="dpaper"><ProgrammeDocument data={data} org={org} kind={audience} adaptation={adaptation} onCopyPart={empty ? undefined : copy.copyPart} /></div></div>
      <CopyToast msg={copy.msg} />
      {mounted && createPortal(<div id="print-dossier"><ProgrammeDocument data={data} org={org} kind={audience} adaptation={adaptation} /></div>, document.body)}
    </div>
  );
}
