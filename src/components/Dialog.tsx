import { useEffect, useId, useRef, type ReactNode } from "react";

/** Native modal dialog: the browser handles focus trapping, Escape and restoring focus. */
export function Dialog({
  title, onClose, children, size = "normal", tone = "paper",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "normal" | "wide";
  tone?: "paper" | "sky";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    document.documentElement.classList.add("has-dialog");
    return () => {
      document.documentElement.classList.remove("has-dialog");
      el?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog dialog-${size} dialog-${tone}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header className="dialog-head">
        <h2 id={id}>{title}</h2>
        <button className="close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
