import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean; onClose: () => void; title: string; icon?: React.ReactNode;
  tone?: 'default' | 'danger' | 'ai'; children: React.ReactNode; footer?: React.ReactNode;
  dismissible?: boolean; size?: 'sm' | 'md'; initialFocusRef?: React.RefObject<HTMLElement | null>;
}

export function ModalShell({ open, onClose, title, icon, tone = 'default', children, footer, dismissible = true, size = 'sm', initialFocusRef }: ModalShellProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const reduceMotion = useReducedMotion();
  onCloseRef.current = onClose;
  if (!open && document.activeElement instanceof HTMLElement) openerRef.current = document.activeElement;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const focusables = panel?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
    (initialFocusRef?.current || focusables?.[0] || panel)?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const targets = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'));
      if (!targets.length) { event.preventDefault(); panelRef.current.focus(); return; }
      const first = targets[0]; const last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keydown);
    return () => { window.removeEventListener('keydown', keydown); openerRef.current?.focus(); };
  }, [open, dismissible, initialFocusRef]);

  const toneClass = tone === 'danger' ? 'text-cyber-red' : tone === 'ai' ? 'text-cyber-magenta' : 'text-cyber-green';
  return createPortal(<AnimatePresence>{open && <>
    {dismissible && <button type="button" aria-label="Fechar" onClick={onClose} className="ds-menu-backdrop fixed inset-0 z-[1100]" />}
    <motion.section ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} initial={reduceMotion ? false : { y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={reduceMotion ? undefined : { y: '100%', opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className={`ds-menu ds-modal-tone-${tone} fixed inset-x-0 bottom-0 z-[1101] flex max-h-[90dvh] flex-col rounded-t-xl sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-md ${size === 'md' ? 'sm:max-w-md' : 'sm:max-w-sm'} sm:bottom-auto`}>
      <header className="flex shrink-0 items-center justify-between border-b border-cyber-border px-4 py-3"><div className="flex items-center gap-2">{icon && <span className={toneClass}>{icon}</span>}<h2 id={titleId} className="font-sans text-base font-semibold text-cyber-text">{title}</h2></div><button type="button" aria-label="Fechar" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel"><X size={20} aria-hidden="true" /></button></header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      {footer && <footer className="shrink-0 border-t border-cyber-border p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">{footer}</footer>}
    </motion.section>
  </>}</AnimatePresence>, document.body);
}
