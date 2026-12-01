"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** Boîte de dialogue modale native : piège le focus, se ferme avec Échap, rend le focus à l'appelant. */
export function ConfirmDialog(props: {
  open: boolean; title: string; children: ReactNode;
  actions: { label: string; onClick: () => void; secondary?: boolean }[];
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, onCancel } = props;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby="dlg-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id="dlg-title">{props.title}</h2>
      <div>{props.children}</div>
      <div className="row" style={{ marginTop: 16 }}>
        {props.actions.map((a) => (
          <button key={a.label} type="button" className={a.secondary ? "secondary" : ""} onClick={a.onClick}>{a.label}</button>
        ))}
      </div>
    </dialog>
  );
}
