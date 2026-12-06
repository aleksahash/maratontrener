import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export function Dialog({ id, label, close, children }: {
  id: string; label: string; close: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog id={id} ref={ref} aria-labelledby={label} onCancel={event => { event.preventDefault(); close(); }}>
    {children}
  </dialog>;
}
