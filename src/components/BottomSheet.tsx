import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Modal panel: a bottom sheet on phones, a side panel on wider screens.
 * Escape or the backdrop closes it; focus moves into it and returns to the opener on close.
 */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && panel.current) {
        // Keep keyboard focus inside the panel while it is open.
        const focusable = panel.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end">
      <div className="absolute inset-0 bg-stone-900/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        className="relative flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl outline-none md:max-h-none md:w-[26rem] md:rounded-none dark:bg-stone-900"
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-stone-300 md:hidden dark:bg-stone-700" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 pt-3 pb-3 dark:border-stone-800">
          <div id="sheet-title" className="min-w-0">
            {title}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <span aria-hidden="true" className="text-2xl leading-none">×</span>
            <span className="sr-only">Close</span>
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
        {footer && <div className="border-t border-stone-200 px-5 py-3 dark:border-stone-800">{footer}</div>}
      </div>
    </div>
  );
}
