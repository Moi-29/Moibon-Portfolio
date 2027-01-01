import * as React from "react";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title} data-lenis-prevent className="m-auto w-[min(56rem,94vw)] cursor-auto rounded-xl border border-line-strong bg-surface p-4 text-ivory backdrop:bg-black/80 [&_*]:!cursor-auto">
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-sm">{title}</p>
        <button type="button" onClick={onClose} className="rounded-full border border-line-strong px-3 py-1 text-xs">Close</button>
      </div>
      {children}
    </dialog>
  );
}
