"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Block } from "../../domain";
import { copyPayload, documentParts } from "../../domain/clipboard";
import { copyRich } from "../lib/copy";

const CopyIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
);

/**
 * Copier le document entier ou une partie (G2-36) : renvoie les deux actions et le message à afficher.
 * Le message dit ce qui a été copié, où le coller et combien de mentions restent « [À compléter : …] ».
 */
export function useDocumentCopy(blocks: Block[]) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const run = useCallback(async (part: Block[], what: string) => {
    const p = copyPayload(part);
    try {
      const how = await copyRich(p.html, p.text);
      const gaps = p.gaps ? ` ${p.gaps} mention${p.gaps > 1 ? "s" : ""} à compléter y figure${p.gaps > 1 ? "nt" : ""} entre crochets.` : "";
      const where = how === "rich" ? "Collez-le dans Word, Google Docs ou votre logiciel (Ctrl+V)." : "Copié en texte simple : collez-le dans votre logiciel (Ctrl+V).";
      setMsg({ ok: true, text: `${what} copié. ${where}${gaps}` });
    } catch (e) {
      setMsg({ ok: false, text: `La copie n'a pas pu se faire (${(e as Error).message}). Sélectionnez le texte dans l'aperçu et copiez-le avec Ctrl+C.` });
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 8000);
  }, []);
  const copyAll = useCallback(() => run(blocks, "Document"), [blocks, run]);
  const copyPart = useCallback((title: string) => {
    const part = documentParts(blocks).find((x) => x.title === title);
    if (part) void run(part.blocks, `« ${title} »`);
  }, [blocks, run]);
  return { copyAll, copyPart, msg };
}

export function CopyAllButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <button type="button" className="copyall" disabled={disabled} onClick={onClick}><CopyIcon size={18} /> Copier le document</button>;
}

/** Bouton « Copier cette partie » à côté d'un intertitre de l'aperçu. */
export function CopyPartButton({ title, onCopy }: { title: string; onCopy: (title: string) => void }) {
  return (
    <button type="button" className="copypart" aria-label={`Copier la partie « ${title} »`} onClick={() => onCopy(title)}>
      <CopyIcon /><span className="cp-l">Copier cette partie</span>
    </button>
  );
}

/** Message de confirmation (annoncé aux lecteurs d'écran). */
export function CopyToast({ msg }: { msg: { ok: boolean; text: string } | null }) {
  return <div className={`copytoast${msg ? " on" : ""}${msg && !msg.ok ? " ko" : ""}`} role="status" aria-live="polite">{msg?.text ?? ""}</div>;
}
