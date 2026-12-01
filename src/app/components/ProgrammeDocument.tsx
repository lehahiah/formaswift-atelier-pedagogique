import { ACTIVITY_FORMAT_LABELS, ACTIVITY_FORMAT_PLURALS, bloomLevelOf, computeDuration, computeModality, scenarioFacts, type Organization, type ProjectData } from "../../domain";
import { buildView, flatten } from "../../domain/mindmap/model";

export type DocKind = "programme" | "syllabus";
const has = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
const lines = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
const RECOG_TEXT = { none: "Aucune reconnaissance particulière (ni certification, ni attestation).", attestation: "Attestation de fin de formation (pas de certification inscrite au RNCP ou au RS)." } as const;

/**
 * Le document tel qu'il est produit : programme de formation (information du public) ou syllabus (document pédagogique).
 * Chaque mention absente apparaît comme un encadré « À compléter » (cliquable à l'écran) : rien n'est inventé ni supposé.
 */
export function ProgrammeDocument({ data, org, kind, onGap }: { data: ProjectData; org: Organization; kind: DocKind; onGap?: (field: string) => void }) {
  const o = data.project.offer ?? {};
  const f = scenarioFacts(data);
  const gap = (field: string, label: string) => (
    <a className="gap" href={`#f-${field.replace(/\./g, "-")}`} onClick={(e) => { if (onGap) { e.preventDefault(); onGap(field); } }}>À compléter : {label}</a>
  );
  const txt = (v: string | undefined, field: string, label: string) => (has(v) ? <>{lines(v).map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}</> : gap(field, label));
  const dur = f.durationKnown ? computeDuration(data) : null;
  const durText = dur ? (dur.totalMin !== null ? hm(dur.totalMin) : `de ${hm(dur.minMin)} à ${hm(dur.maxMin)}`) : null;
  const mod = f.modalityKnown ? computeModality(data) : null;
  const modText = mod ? [mod.psa.P > 0 && "présentiel", mod.psa.S > 0 && "à distance synchrone", mod.psa.A > 0 && "à distance asynchrone"].filter(Boolean).join(", ") : null;
  const objectives = data.entities.objectives;
  const seqs = data.entities.sequences.map((s) => ({ s, acts: data.entities.activities.filter((a) => a.sequenceId === s.id) }));
  const outline = flatten(buildView(data).roots);
  const byFormat = new Map<string, number>();
  for (const act of data.entities.activities) if (act.format) byFormat.set(act.format, (byFormat.get(act.format) ?? 0) + (act.durationMin ?? 0));
  const methods = [...byFormat.entries()].map(([k, m]) => `${ACTIVITY_FORMAT_PLURALS[k as keyof typeof ACTIVITY_FORMAT_PLURALS]}${m > 0 ? ` (${m} min)` : ""}`).join(", ");
  const evalRows = data.entities.assessments.map((a) => ({
    acts: a.activityIds.map((id) => data.entities.activities.find((x) => x.id === id)?.title).filter(Boolean) as string[],
    crit: data.entities.criteria.filter((c) => c.assessmentId === a.id).map((c) => c.label),
  })).filter((r) => r.crit.length > 0);
  const certNeeded = o.recognition === "rncp" || o.recognition === "rs";
  const c = o.certification ?? {};
  const updated = has(o.updatedOn) ? new Date(o.updatedOn).toLocaleDateString("fr-FR") : null;

  const content = seqs.length > 0 ? (
    kind === "syllabus" ? (
      <table><thead><tr><th>Séquence</th><th>Activité</th><th>Format</th><th>Durée</th></tr></thead><tbody>
        {seqs.flatMap(({ s, acts }) => acts.map((a, i) => <tr key={a.id}><td>{i === 0 ? s.title : ""}</td><td>{a.title}</td><td>{a.format ? ACTIVITY_FORMAT_LABELS[a.format] : "à préciser"}</td><td>{a.durationMin === null ? "à préciser" : `${a.durationMin} min`}</td></tr>))}
      </tbody></table>
    ) : <ul>{seqs.map(({ s, acts }) => <li key={s.id}><strong>{s.title}</strong>{acts.length ? ` : ${acts.map((a) => a.title + (a.durationMin === null ? "" : ` (${a.durationMin} min)`)).join(" ; ")}` : ""}</li>)}</ul>
  ) : outline.length > 1 ? <ul>{outline.map((n) => <li key={n.id} style={{ marginLeft: n.depth * 14 }}>{n.label}</li>)}</ul> : <p>{gap("content", "contenu : carte des compétences ou déroulé")}</p>;

  const align = objectives.length > 0 && data.entities.activities.length > 0 && kind === "syllabus" ? (
    <table><thead><tr><th>Objectif</th><th>Activités</th><th>Évaluation et critères</th></tr></thead><tbody>
      {objectives.map((ob) => {
        const acts = data.entities.activities.filter((a) => a.objectiveIds.includes(ob.id)).map((a) => a.title);
        const links = data.relations.assessmentLinks.filter((l) => l.objectiveId === ob.id);
        const ev = links.map((l) => data.entities.criteria.filter((cr) => l.criterionIds.includes(cr.id)).map((cr) => cr.label).join(" ; ")).filter(Boolean);
        return <tr key={ob.id}><td>{ob.label}</td><td>{acts.join(" ; ") || "à préciser"}</td><td>{ev.join(" | ") || "à préciser"}</td></tr>;
      })}
    </tbody></table>
  ) : null;

  const recognition = !o.recognition ? gap("offer.recognition", "type de reconnaissance")
    : !certNeeded ? <p>{RECOG_TEXT[o.recognition as "none" | "attestation"]}</p>
    : <>
        <p><strong>{has(c.label) ? c.label : "…"}</strong> : code {has(c.code) ? c.code : "…"}, certificateur {has(c.certifier) ? c.certifier : "…"}, niveau {has(c.level) ? c.level : "…"}, enregistrée le {has(c.registeredOn) ? c.registeredOn : "…"}. Poursuites d'études : {has(c.nextSteps) ? c.nextSteps : "…"}.</p>
        {["label", "code", "certifier", "level", "registeredOn", "nextSteps"].some((k) => !has((c as Record<string, string | undefined>)[k])) && <p>{gap("offer.certification", "libellé, code, certificateur, niveau, date, poursuites d'études")}</p>}
      </>;

  return (
    <article className="progdoc" aria-label={kind === "programme" ? "Programme de formation" : "Syllabus"}>
      <span className="meta">{kind === "programme" ? "Programme de formation, information du public" : "Syllabus, document pédagogique"}</span>
      <h2>{data.project.title}</h2>
      <div className="rb" aria-hidden="true" />

      <h3>Public et prérequis</h3>
      {has(data.project.audience) && <p>{data.project.audience}</p>}
      <p>{o.noPrerequisites === true ? "Aucun prérequis." : txt(o.prerequisites, "offer.prerequisites", "prérequis ou « aucun prérequis »")}</p>

      <h3>{kind === "syllabus" ? "Objectifs et niveau visé" : "Objectifs"}</h3>
      {objectives.length === 0 ? <p>{gap("objectives", "objectifs (espace Objectifs)")}</p> : (
        <>
          <p className="meta">À l'issue de la formation, l'apprenant sera capable de :</p>
          <ul>{objectives.map((ob) => { const b = bloomLevelOf(ob.label); return <li key={ob.id}>{ob.label}{kind === "syllabus" && b ? <span className="lv">Marche {b.level} · {b.name}</span> : null}</li>; })}</ul>
        </>
      )}

      <h3>{kind === "syllabus" ? "Plan développé" : "Contenu"}</h3>
      {content}
      {align && (<><h3>Alignement objectifs, activités, évaluations</h3>{align}</>)}

      <h3>Durée, horaires, effectifs</h3>
      <p>Durée : {durText ?? txt(o.durationText, "offer.durationText", "durée")}. Horaires : {txt(o.schedule, "offer.schedule", "horaires")}. Effectif : {txt(o.groupSize, "offer.groupSize", "effectifs")}.</p>

      <h3>{kind === "syllabus" ? "Méthodes pédagogiques et modalités" : "Modalités et méthodes pédagogiques"}</h3>
      <p>Modalités : {modText ?? txt(o.modalitiesText, "offer.modalitiesText", "modalités pédagogiques (lieu, synchrone ou asynchrone)")}.</p>
      <p>Méthodes : {f.formatsAll ? methods : txt(o.methodsText, "offer.methodsText", "méthodes mobilisées (format de chaque activité)")}.</p>
      {data.entities.resources.length > 0 && <p>Ressources : {data.entities.resources.map((r) => r.title).join(", ")}.</p>}

      <h3>Modalités d'évaluation</h3>
      {evalRows.length > 0 ? <ul>{evalRows.map((r, i) => <li key={i}>{r.acts.length ? `${r.acts.join(", ")} : ` : ""}{r.crit.join(" ; ")}</li>)}</ul> : <p>{txt(o.evaluationText, "offer.evaluationText", "modalités d'évaluation")}</p>}
      <p>Sanction éventuelle : {txt(o.sanction, "offer.sanction", "sanction éventuelle de la formation")}</p>

      {kind === "programme" && (
        <>
          <h3>Reconnaissance délivrée</h3>
          {recognition}
          <h3>Financement, tarif, délais d'accès</h3>
          <p>Financement : {txt(o.financing, "offer.financing", "modalités de financement")}</p>
          <p>Tarif : {txt(o.price, "offer.price", "tarif")}</p>
          <p>Délais d'accès : {txt(o.accessDelay, "offer.accessDelay", "délais d'accès")}</p>
          <h3>Contacts et accessibilité</h3>
          <p>{txt(org.contact, "org.contact", "contact (fiche de l'organisme)")}</p>
          <p>{txt(org.handicap, "org.handicap", "accessibilité aux personnes en situation de handicap (fiche de l'organisme)")}</p>
          <h3>Intervenants</h3>
          <p>{txt(o.trainers, "offer.trainers", "formateurs, diplômes, titres ou références")}</p>
          <h3>Règlement intérieur</h3>
          <p>{txt(org.rules, "org.rules", "règlement intérieur (fiche de l'organisme)")}</p>
          <h3>Résultats</h3>
          <p>{txt(o.results, "offer.results", "indicateurs de résultats et méthode de calcul")}</p>
        </>
      )}
      {kind === "syllabus" && (
        <>
          <h3>Référents</h3>
          <p>Pédagogique : {txt(o.refPedagogical, "offer.refPedagogical", "référent pédagogique")} · Administratif : {txt(o.refAdministrative, "offer.refAdministrative", "référent administratif")}</p>
        </>
      )}
      <p className="meta" style={{ marginTop: 12 }}>Mis à jour le : {updated ?? gap("offer.updatedOn", "date de mise à jour")}</p>
      <div className="foot">© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.</div>
    </article>
  );
}
