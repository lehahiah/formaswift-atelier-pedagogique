import { Fragment } from "react";
import { CopyPartButton } from "./DocumentCopy";
import { documentBlocks, type AdaptationInfo, type AnyDocKind, type Block, type DocKind, type Inline, type Organization, type ProjectData } from "../../domain";

export type { DocKind };

/**
 * Le document tel qu'il est produit : programme de formation (information du public) ou syllabus (document pédagogique).
 * Il affiche le modèle `programmeBlocks`, le même que celui de l'export Word. Chaque mention absente est un encadré « À compléter » cliquable.
 */
export function ProgrammeDocument({ data, org, kind, onGap, adaptation, onCopyPart }: { data: ProjectData; org: Organization; kind: AnyDocKind; onGap?: (field: string) => void; adaptation?: AdaptationInfo | undefined; onCopyPart?: ((title: string) => void) | undefined }) {
  const blocks = documentBlocks(data, org, kind, undefined, adaptation);
  const inline = (xs: Inline[]) => xs.map((x, i) => {
    if (x.t === "text") return <Fragment key={i}>{x.bold ? <strong>{x.text}</strong> : x.text}</Fragment>;
    if (x.t === "br") return <br key={i} />;
    if (x.t === "tag") return <span key={i} className="lv">{x.text}</span>;
    return <a key={i} className="gap" href={`#f-${x.field.replace(/\./g, "-")}`} onClick={(e) => { if (onGap) { e.preventDefault(); onGap(x.field); } }}>À compléter : {x.label}</a>;
  });
  const title = blocks.find((b): b is Extract<Block, { t: "title" }> => b.t === "title")?.text ?? "";
  return (
    <article className="progdoc" aria-label={{ programme: "Programme de formation", syllabus: "Syllabus", concepteur: "Dossier de conception, version concepteur", apprenant: "Dossier de conception, version apprenant" }[kind]}>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "kicker": return <span key={i} className="meta">{b.text}</span>;
          case "title": return <Fragment key={i}><h2>{title}</h2><div className="rb" aria-hidden="true" /></Fragment>;
          case "h": return onCopyPart ? <div key={i} className="hcopy"><h3>{b.text}</h3><CopyPartButton title={b.text} onCopy={onCopyPart} /></div> : <h3 key={i}>{b.text}</h3>;
          case "p": return <p key={i} className={b.muted ? "meta" : undefined} style={b.muted && b.inline[0]?.t === "text" && b.inline[0].text.startsWith("Mis à jour") ? { marginTop: 12 } : undefined}>{inline(b.inline)}</p>;
          case "ul": return <ul key={i}>{b.items.map((it, j) => <li key={j} style={it.depth ? { marginLeft: it.depth * 14 } : undefined}>{inline(it.inline)}</li>)}</ul>;
          case "table": return (
            <table key={i}><thead><tr>{b.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{inline(c)}</td>)}</tr>)}</tbody></table>
          );
          case "map": return <figure key={i} className="mapfig" role="img" aria-label={b.alt} dangerouslySetInnerHTML={{ __html: b.svg }} />;
          case "foot": return <div key={i} className="foot">{b.text}</div>;
        }
      })}
    </article>
  );
}
