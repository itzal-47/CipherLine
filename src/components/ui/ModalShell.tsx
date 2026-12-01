import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';

const modalStack: string[] = [];

interface ModalShellProps {
  open: boolean; onClose: () => void; title: string; icon?: React.ReactNode;
  tone?: 'default' | 'danger' | 'ai'; children: React.ReactNode; footer?: React.ReactNode;
  dismissible?: boolean; size?: 'sm' | 'md'; initialFocusRef?: React.RefObject<HTMLElement | null>;
}

export function ModalShell({ open, onClose, title, icon, tone = 'default', children, footer, dismissible = true, size = 'sm', initialFocusRef }: ModalShellProps) {
  const titleId = useId();
  const modalId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const reduceMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 640px)').matches);
  onCloseRef.current = onClose;

  useEffect(() => {
    const media = window.matchMedia('(min-width: 640px)');
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalStack.push(modalId);
    return () => {
      const wasTop = modalStack[modalStack.length - 1] === modalId;
      const index = modalStack.lastIndexOf(modalId);
      if (index !== -1) modalStack.splice(index, 1);
      if (wasTop && openerRef.current?.isConnected) openerRef.current.focus();
    };
  }, [open, modalId]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const bodyFocusables = Array.from(panel?.querySelectorAll<HTMLElement>('.ds-modal-body button:not([disabled]), .ds-modal-body input:not([disabled]), .ds-modal-body select:not([disabled]), .ds-modal-body textarea:not([disabled]), .ds-modal-body a[href], footer button:not([disabled]), footer input:not([disabled]), footer select:not([disabled]), footer textarea:not([disabled]), footer a[href]') ?? []);
    (initialFocusRef?.current || bodyFocusables[0] || panel)?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== modalId) return;
      if (event.key === 'Escape' && dismissible) { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const targets = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'));
      if (!targets.length) { event.preventDefault(); panelRef.current.focus(); return; }
      const first = targets[0]; const last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [open, dismissible, modalId]);

  const toneClass = tone === 'danger' ? 'text-cyber-red' : tone === 'ai' ? 'text-cyber-magenta' : 'text-cyber-green';
  const enter = reduceMotion ? false : isDesktop ? { opacity: 0, scale: 0.97 } : { y: '100%', opacity: 0 };
  const exit = reduceMotion ? undefined : isDesktop ? { opacity: 0, scale: 0.97 } : { y: '100%', opacity: 0 };
  return createPortal(<AnimatePresence>{open && <>
    {dismissible && <button type="button" aria-label="Fechar" onClick={onClose} className="ds-menu-backdrop fixed inset-0 z-[1100]" />}
    <div className="pointer-events-none fixed inset-0 z-[1101] flex items-end justify-center sm:items-center sm:p-4">
    <motion.section ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} initial={enter} animate={{ y: 0, opacity: 1, scale: 1 }} exit={exit} transition={{ duration: reduceMotion ? 0 : 0.2 }} className={`ds-surface ds-modal-tone-${tone} pointer-events-auto flex w-full max-h-[90dvh] flex-col rounded-t-xl sm:rounded-md ${size === 'md' ? 'sm:max-w-md' : 'sm:max-w-sm'}`}>
      <header className="flex shrink-0 items-center justify-between border-b border-cyber-border px-4 py-3"><div className="flex items-center gap-2">{icon && <span className={toneClass}>{icon}</span>}<h2 id={titleId} className="font-sans text-base font-semibold text-cyber-text">{title}</h2></div><button type="button" aria-label="Fechar" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><X size={20} aria-hidden="true" /></button></header>
      <div className="ds-modal-body min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      {footer && <footer className="shrink-0 border-t border-cyber-border p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">{footer}</footer>}
    </motion.section>
    </div>
  </>}</AnimatePresence>, document.body);
}
