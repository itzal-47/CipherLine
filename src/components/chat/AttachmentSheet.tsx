import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BarChart2, Clock, Image as ImageIcon } from 'lucide-react';

interface AttachmentSheetProps {
  open: boolean;
  onClose: () => void;
  onImage: () => void;
  onPoll: () => void;
  onCapsule: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

export function AttachmentSheet({ open, onClose, onImage, onPoll, onCapsule, triggerRef }: AttachmentSheetProps) {
  const reduceMotion = useReducedMotion();
  const sheetRef = useRef<HTMLDivElement>(null);
  const firstActionRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        triggerRef.current?.focus();
      }
      return;
    }
    wasOpenRef.current = true;
    firstActionRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !sheetRef.current) return;
      const items = Array.from(sheetRef.current.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, triggerRef]);

  return createPortal(
    <AnimatePresence>
      {open && <>
        <button type="button" aria-label="Fechar anexos" onClick={onClose} className="ds-menu-backdrop fixed inset-0 z-[1000]" />
        <motion.div ref={sheetRef} role="dialog" aria-modal="true" aria-label="Anexar" initial={reduceMotion ? false : { y: '100%' }} animate={{ y: 0 }} exit={reduceMotion ? undefined : { y: '100%' }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="ds-menu ds-glass fixed bottom-0 left-1/2 z-[1001] flex w-full max-w-[480px] -translate-x-1/2 flex-col gap-1 rounded-t-xl p-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <button ref={firstActionRef} type="button" className="ds-menu-item" onClick={() => { onImage(); onClose(); }}><ImageIcon size={22} aria-hidden="true" /> Imagem</button>
          <button type="button" className="ds-menu-item" onClick={() => { onPoll(); onClose(); }}><BarChart2 size={22} aria-hidden="true" /> Enquete</button>
          <button type="button" className="ds-menu-item" onClick={() => { onCapsule(); onClose(); }}><Clock size={22} aria-hidden="true" /> Cápsula do tempo</button>
        </motion.div>
      </>}
    </AnimatePresence>, document.body,
  );
}
