"use client";
import { evaluationSummary } from "../../domain/assessmentMethods";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { allMentionsPresent, countOk, documentBlocks, programmeMentions, syllabusMentions, CERT_FIELDS, type AdaptationInfo, type Mention, type Offer, type Organization, type ProjectData } from "../../domain";
import { ProgrammeDocument, type DocKind } from "./ProgrammeDocument";
import { CopyAllButton, CopyToast, useDocumentCopy } from "./DocumentCopy";
import { exportProgrammeWord } from "../lib/word";
import { printEstablishedBy } from "../lib/print";

type Field = { ref: string; label: string; kind: "text" | "area" | "date" | "check"; group: string; hint?: string };
const GROUPS = ["Public et accès", "Reconnaissance", "Conditions", "Déroulé (si le projet ne le décrit pas encore)", "Organisation", "Résultats et mise à jour", "Syllabus", "Mon organisme (commun à tous vos projets)"] as const;
const FIELDS: Field[] = [
  { ref: "offer.prerequisites", label: "Prérequis", kind: "area", group: GROUPS[0] },
  { ref: "offer.noPrerequisites", label: "Aucun prérequis", kind: "check", group: GROUPS[0] },
  { ref: "offer.accessDelay", label: "Délais d'accès", kind: "text", group: GROUPS[0] },
  { ref: "offer.financing", label: "Modalités de financement", kind: "area", group: GROUPS[2] },
  { ref: "offer.price", label: "Tarif", kind: "text", group: GROUPS[2] },
  { ref: "offer.sanction", label: "Sanction éventuelle de la formation", kind: "text", group: GROUPS[2], hint: "Par exemple : attestation de fin de formation, ou « aucune »." },
  { ref: "offer.durationText", label: "Durée", kind: "text", group: GROUPS[3], hint: "Utilisée seulement si les durées des activités ne sont pas toutes connues." },
  { ref: "offer.modalitiesText", label: "Modalités pédagogiques", kind: "text", group: GROUPS[3], hint: "Lieu (présentiel, distance), synchrone ou asynchrone." },
  { ref: "offer.methodsText", label: "Méthodes mobilisées", kind: "area", group: GROUPS[3] },
  { ref: "offer.evaluationText", label: "Modalités d'évaluation", kind: "area", group: GROUPS[3] },
  { ref: "offer.trainers", label: "Formateurs : nom, diplôme, titre ou référence (un par ligne)", kind: "area", group: GROUPS[4] },
  { ref: "offer.schedule", label: "Horaires", kind: "text", group: GROUPS[4] },
  { ref: "offer.groupSize", label: "Effectif (minimum et maximum)", kind: "text", group: GROUPS[4] },
  { ref: "offer.results", label: "Indicateurs de résultats et méthode de calcul", kind: "area", group: GROUPS[5], hint: "Par exemple : taux de satisfaction, nombre de réponses, méthode de calcul." },
  { ref: "offer.updatedOn", label: "Date de mise à jour de l'information", kind: "date", group: GROUPS[5] },
  { ref: "offer.refPedagogical", label: "Référent pédagogique", kind: "text", group: GROUPS[6] },
  { ref: "offer.refAdministrative", label: "Référent administratif", kind: "text", group: GROUPS[6] },
  { ref: "org.contact", label: "Contact (personne chargée des relations avec les stagiaires)", kind: "area", group: GROUPS[7] },
  { ref: "org.handicap", label: "Accessibilité aux personnes en situation de handicap (référent, conditions d'accès, adaptations)", kind: "area", group: GROUPS[7] },
  { ref: "org.rules", label: "Règlement intérieur applicable (lien ou renvoi)", kind: "text", group: GROUPS[7] },
];
const CERT_LABELS: Record<(typeof CERT_FIELDS)[number], string> = { label: "Libellé exact de la certification", code: "Code RNCP ou RS", certifier: "Certificateur", level: "Niveau de la certification", registeredOn: "Date d'enregistrement", nextSteps: "Poursuites d'études envisageables (ou aucune)" };
const idOf = (ref: string) => `f-${ref.replace(/\./g, "-")}`;
const STATE_TEXT = { ok: "Présent", partial: "Partiel", missing: "Manquant" } as const;

/**
 * Programme de formation et syllabus (G2-22) : liste des mentions avec leur source, champs à renseigner, aperçu du document, impression ou PDF.
 * L'atelier signale ce qui manque ; il ne dit jamais « conforme » : la conformité est appréciée par l'auditeur.
 */
export function ProgrammeEditor({ data, org, onOffer, onOrg, onNavigate, adaptation }: {
  data: ProjectData; org: Organization; adaptation?: AdaptationInfo | undefined;
  onOffer: (patch: Partial<Offer>) => void; onOrg: (patch: Partial<Organization>) => void; onNavigate: (space: "carte" | "objectifs") => void;
}) {
  const [kind, setKind] = useState<DocKind>("programme");
  const [mounted, setMounted] = useState(false);
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(new Set([GROUPS[0]]));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setMounted(true), []);
  const o = data.project.offer ?? {};
  const blocks = useMemo(() => documentBlocks(data, org, kind, undefined, adaptation), [data, org, kind, adaptation]);
  const copy = useDocumentCopy(blocks);
  const mentions = useMemo<Mention[]>(() => (kind === "programme" ? programmeMentions(data, org) : syllabusMentions(data, org)), [data, org, kind]);
  const ok = countOk(mentions);
  const established = !!org.name?.trim() && !!org.author?.trim();
  const ready = allMentionsPresent(mentions) && established;
  const certNeeded = o.recognition === "rncp" || o.recognition === "rs";

  function focusField(field: string) {
    if (field === "objectives") { onNavigate("objectifs"); return; }
    if (field === "content") { onNavigate("carte"); return; }
    const ref = field === "offer.certification" ? "offer.certification.label" : field;
    const group = FIELDS.find((f) => f.ref === field)?.group ?? (field.startsWith("offer.certification") || field === "offer.recognition" ? GROUPS[1] : GROUPS[0]);
    setOpenGroups((s) => new Set([...s, group]));
    // le groupe doit être déplié avant que le champ puisse recevoir le focus
    setTimeout(() => { const el = document.getElementById(idOf(ref)); if (el) { el.scrollIntoView({ block: "center" }); (el as HTMLElement).focus({ preventScroll: true }); } }, 30);
  }

  async function word(draft: boolean) {
    setBusy(true);
    try { const name = await exportProgrammeWord(data, org, kind, draft, adaptation); setNote(`Fichier Word produit : ${name}.${draft ? " Les mentions manquantes y figurent en « À compléter »." : ""}`); }
    catch (e) { setNote(`Le fichier Word n'a pas pu être produit : ${(e as Error).message}`); }
    finally { setBusy(false); }
  }

  function print(draft: boolean) {
    document.body.classList.add("printing");
    setNote(draft ? "Impression d'un brouillon : les mentions manquantes y figurent en « À compléter »." : "Impression du document à diffuser.");
    const clear = printEstablishedBy(org);
    const done = () => { document.body.classList.remove("printing"); clear(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  }

  const value = (ref: string): string => {
    if (ref.startsWith("org.")) return (org as Record<string, string | undefined>)[ref.slice(4)] ?? "";
    return String((o as Record<string, unknown>)[ref.slice(6)] ?? "");
  };
  const change = (ref: string, v: string | boolean) => {
    if (ref.startsWith("org.")) onOrg({ [ref.slice(4)]: v as string } as Partial<Organization>);
    else onOffer({ [ref.slice(6)]: v } as Partial<Offer>);
  };
  const missing = (g: string) => FIELDS.filter((f) => f.group === g && f.kind !== "check").filter((f) => !value(f.ref).trim()).length;

  // G2-34 : texte proposé d'après les évaluations du déroulé, tant qu'il n'est pas déjà dans le champ
  const evalSummary = evaluationSummary(data);
  const evalProposal = evalSummary && !value("offer.evaluationText").includes(evalSummary) ? (
    <div key="eval-prop" className="mprop">
      <b>Proposé d'après vos évaluations</b>
      <p className="ptext">{evalSummary}</p>
      <div className="row">
        <button type="button" className="sm" onClick={() => change("offer.evaluationText", evalSummary)}>Utiliser ce texte</button>
        {value("offer.evaluationText").trim() && <button type="button" className="secondary sm" onClick={() => change("offer.evaluationText", `${value("offer.evaluationText").trim()}\n${evalSummary}`)}>L'ajouter au texte existant</button>}
      </div>
      <span className="meta">Une fois repris, le texte est à vous : l'atelier ne le modifie plus.</span>
    </div>
  ) : null;
  const input = (f: Field) => f.ref === "offer.evaluationText" && evalProposal ? [inputOf(f), evalProposal] : inputOf(f);
  const inputOf = (f: Field) => f.kind === "check" ? (
    <label key={f.ref} className="f inline"><input id={idOf(f.ref)} type="checkbox" checked={o.noPrerequisites === true} onChange={(e) => change(f.ref, e.target.checked)} /> {f.label}</label>
  ) : (
    <label key={f.ref} className="f">{f.label}{f.hint && <span className="hint">{f.hint}</span>}
      {f.kind === "area"
        ? <textarea id={idOf(f.ref)} value={value(f.ref)} onChange={(e) => change(f.ref, e.target.value)} rows={2} />
        : <input id={idOf(f.ref)} type={f.kind === "date" ? "date" : "text"} value={value(f.ref)} onChange={(e) => change(f.ref, e.target.value)} autoComplete="off" />}
    </label>
  );

  return (
    <div className="prog">
      <p className="meta">Le document est produit à partir de votre projet. Ce qui manque s'affiche en rose dans le document et dans la liste : un clic vous amène au champ à remplir. L'atelier signale ce qui manque ; il ne dit jamais « conforme » : c'est l'auditeur qui apprécie.</p>
      <div className="seg" role="tablist" aria-label="Document">
        <button type="button" role="tab" aria-selected={kind === "programme"} onClick={() => setKind("programme")}>Programme (public)</button>
        <button type="button" role="tab" aria-selected={kind === "syllabus"} onClick={() => setKind("syllabus")}>Syllabus (pédagogique)</button>
      </div>
      <div className="prog-cols">
        <div className="prog-side">
          <section className="card prog-sum" aria-labelledby="h-mentions">
            <h3 id="h-mentions">Mentions renseignées : {ok} sur {mentions.length}</h3>
            <div className="pc-track" aria-hidden="true"><i style={{ width: `${(100 * ok) / mentions.length}%` }} /></div>
            <p className="meta" role="status" aria-live="polite">{ready ? "Toutes les mentions de la liste sont renseignées. La conformité reste appréciée par l'auditeur." : `${[mentions.length - ok > 0 && `${mentions.length - ok} mention(s) à renseigner`, !established && "la structure et la personne qui établissent le document (carte « Établi par », plus haut)"].filter(Boolean).join(" et ")} avant de diffuser. Un brouillon reste imprimable, avec des encadrés « À compléter ».`}</p>
            <div className="row">
              <button type="button" className="secondary" disabled={busy} onClick={() => void word(true)}>Exporter un brouillon (Word)</button>
              <button type="button" disabled={!ready || busy} onClick={() => void word(false)}>Exporter pour diffusion (Word)</button>
            </div>
            <div className="row">
              <button type="button" className="secondary" onClick={() => print(true)}>Imprimer un brouillon (PDF)</button>
              <button type="button" className="secondary" disabled={!ready} onClick={() => print(false)}>Imprimer pour diffusion (PDF)</button>
            </div>
            <p className="meta" role="status" aria-live="polite">{note || "Word : fichier à ouvrir et retoucher. PDF : dans la fenêtre d'impression, choisissez « Enregistrer au format PDF »."}</p>
            <div className="copybox">
              <b>Reprendre dans un autre logiciel</b>
              <p className="meta">Copiez le document entier, ou une seule partie avec le bouton à côté de son titre, puis collez-le dans Word, Google Docs, votre site ou votre logiciel de gestion (Ctrl+V).</p>
              <CopyAllButton onClick={() => void copy.copyAll()} />
            </div>
          </section>
          <section className="card" aria-labelledby="h-liste">
            <h3 id="h-liste">Liste des mentions et leur source</h3>
            <ul className="ml">
              {mentions.map((m) => (
                <li key={m.n}>
                  <span className={`chip s-${m.state}`}>{STATE_TEXT[m.state]}</span>
                  <span>{m.state !== "ok" ? (m.field ? <a href={`#${idOf(m.field)}`} onClick={(e) => { e.preventDefault(); focusField(m.field!); }}>{m.label}</a> : <>{m.label}{m.detail ? <span className="meta"> ({m.detail})</span> : null}</>) : m.label}</span>
                  <span className="src">{m.source}</span>
                </li>
              ))}
            </ul>
            <p className="meta">Sources : RNQ = référentiel national qualité V10 (indicateur n°) ; CT = Code du travail. Les exemples de preuves du guide ne sont pas des pièces obligatoires.</p>
          </section>
          {GROUPS.map((g) => (
            <details key={g} className="grp" open={openGroups.has(g)} onToggle={(e) => { const open = (e.currentTarget as HTMLDetailsElement).open; setOpenGroups((s) => { const n = new Set(s); if (open) n.add(g); else n.delete(g); return n; }); }}>
              <summary><span>{g}</span><span className="meta">{missing(g) + (g === GROUPS[1] && !o.recognition ? 1 : 0)} à remplir</span></summary>
              <div className="in">
                {FIELDS.filter((f) => f.group === g).map(input)}
                {g === GROUPS[1] && (
                  <>
                    <label className="f">Type de reconnaissance de la formation délivrée
                      <select id={idOf("offer.recognition")} value={o.recognition ?? ""} onChange={(e) => onOffer({ recognition: (e.target.value || undefined) as Offer["recognition"] })}>
                        <option value="">Choisir…</option>
                        <option value="none">Aucune reconnaissance particulière</option>
                        <option value="attestation">Attestation de fin de formation</option>
                        <option value="rncp">Certification inscrite au RNCP</option>
                        <option value="rs">Certification inscrite au RS</option>
                      </select>
                    </label>
                    {certNeeded && CERT_FIELDS.map((k) => (
                      <label key={k} className="f">{CERT_LABELS[k]}
                        <input id={idOf(`offer.certification.${k}`)} type="text" value={o.certification?.[k] ?? ""} autoComplete="off"
                          onChange={(e) => onOffer({ certification: { ...(o.certification ?? {}), [k]: e.target.value } })} />
                      </label>
                    ))}
                  </>
                )}
              </div>
            </details>
          ))}
        </div>
        <div className="prog-view"><div className="paper"><ProgrammeDocument data={data} org={org} kind={kind} adaptation={adaptation} onGap={focusField} onCopyPart={copy.copyPart} /></div></div>
      <CopyToast msg={copy.msg} />
      </div>
      {mounted && createPortal(<div id="print-root">{!ready && <p className="print-draft">BROUILLON : des mentions restent à renseigner.</p>}<ProgrammeDocument data={data} org={org} kind={kind} adaptation={adaptation} /></div>, document.body)}
    </div>
  );
}
