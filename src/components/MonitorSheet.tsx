import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
/** Native top-layer modal: focus trap, inert background and explicit draft-safe close. */
export function MonitorSheet({
  title,
  close,
  children,
  busy = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!,
      previous = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!d.open) {
      if (d.showModal) d.showModal();
      else d.setAttribute("open", "");
    }
    return () => {
      if (d.open && d.close) d.close();
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog
      className="monitor-sheet"
      aria-label={title}
      aria-modal="true"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.target === e.currentTarget &&
          (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)
        )
          close();
      }}
    >
      <div className="sheet-grip" aria-hidden="true" />
      <header className="sheet-toolbar">
        <h2>{title}</h2>
        <button type="button" onClick={close} disabled={busy} aria-label="Detailansicht schließen">
          <Icon name="close" />
        </button>
      </header>
      <div className="sheet-content">{children}</div>
    </dialog>
  );
}
