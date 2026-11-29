import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Clock, Eye, EyeOff, FileText, Image as ImageIcon, Lock, Phone, Settings, UserPlus, Video } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';

interface ChatOptionsDrawerProps {
  open: boolean;
  roomCode: string;
  cryptoVersion: 1 | 2;
  roomSecret: string | null;
  burnLabel: string;
  isGhost: boolean;
  onClose: () => void;
  closeButtonRef: React.RefObject<HTMLButtonElement>;
  triggerRef: React.RefObject<HTMLButtonElement>;
  onInvite: () => void;
  onLock: () => void;
  onVoiceCall: () => void;
  onVideoCall: () => void;
  onBurnSettings: () => void;
  onToggleGhost: () => void;
  onBackground: () => void;
  onPaste: () => void;
  onRoomSettings: () => void;
}

export function ChatOptionsDrawer({ open, roomCode, cryptoVersion, roomSecret, burnLabel, isGhost, onClose, closeButtonRef, triggerRef, onInvite, onLock, onVoiceCall, onVideoCall, onBurnSettings, onToggleGhost, onBackground, onPaste, onRoomSettings }: ChatOptionsDrawerProps) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLElement>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        triggerRef.current?.focus();
      }
      return;
    }
    wasOpenRef.current = true;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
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
  }, [open, closeButtonRef, triggerRef]);

  const runAction = (action: () => void) => {
    onClose();
    action();
  };
  const actionClass = 'ds-menu-item min-h-11 text-[15px]';
  const separatorClass = 'my-1 border-t border-cyber-border';

  return createPortal(
    <AnimatePresence>
      {open && <>
        <button type="button" aria-label="Fechar opções" onClick={onClose} className="ds-menu-backdrop fixed inset-0 z-[1000]" />
        <motion.aside
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Opções da sala"
          initial={reduceMotion ? false : { x: '100%' }}
          animate={{ x: 0 }}
          exit={reduceMotion ? undefined : { x: '100%' }}
          transition={{ duration: reduceMotion ? 0 : 0.2 }}
          className="ds-glass fixed right-0 top-0 z-[1001] flex h-dvh w-[min(320px,88vw)] flex-col border-l border-cyber-border pt-[calc(12px+env(safe-area-inset-top))] pb-[calc(12px+env(safe-area-inset-bottom))]"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-cyber-border px-4 pb-3">
            <h2 className="font-sans text-base font-semibold text-cyber-text">Opções</h2>
            <button ref={closeButtonRef} type="button" aria-label="Fechar opções" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:bg-cyber-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><ArrowLeft size={20} aria-hidden="true" /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
            <h3 className="mb-2 px-1 font-sans text-sm font-medium text-cyber-text-dim">Código da sala</h3>
            <div className="ds-glass mb-3 p-3">
              <div className="flex items-start gap-2">
                <span className="min-w-0 flex-1 select-text break-all font-mono text-lg text-cyber-text">{roomCode}</span>
                <CopyButton text={roomCode} label="Copiar" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded px-2 text-xs hover:bg-cyber-green/10" />
              </div>
              <p className="mt-2 font-mono text-xs text-cyber-amber">{cryptoVersion === 2 ? 'Cifragem v2: a chave vem do segredo do convite.' : 'Cifragem v1 (legado): o código da sala é a chave.'}</p>
            </div>

            {cryptoVersion === 2 && roomSecret && <button type="button" className={actionClass} onClick={() => runAction(onInvite)}><UserPlus size={20} aria-hidden="true"/><span>Convidar</span></button>}
            <button type="button" className={actionClass} onClick={() => runAction(onLock)}><Lock size={20} aria-hidden="true"/><span>Bloquear ecrã</span></button>
            <div className={separatorClass} />
            <button type="button" className={actionClass} onClick={() => runAction(onVoiceCall)}><Phone size={20} aria-hidden="true"/><span>Chamada de voz</span></button>
            <button type="button" className={actionClass} onClick={() => runAction(onVideoCall)}><Video size={20} aria-hidden="true"/><span>Chamada de vídeo</span></button>
            <div className={separatorClass} />
            <button type="button" className={actionClass} onClick={() => runAction(onBurnSettings)}><Clock size={20} aria-hidden="true"/><span className="flex-1">Autodestruição</span><span className="font-mono text-xs text-cyber-text-dim">{burnLabel === 'OFF' ? 'Desligada' : burnLabel}</span></button>
            <button type="button" aria-pressed={isGhost} className={`${actionClass} ${isGhost ? 'bg-cyber-cyan/10 text-cyber-cyan' : ''}`} onClick={() => runAction(onToggleGhost)}>{isGhost ? <EyeOff size={20} aria-hidden="true"/> : <Eye size={20} aria-hidden="true"/>}<span className="flex-1">Modo fantasma</span><span className="font-mono text-xs">{isGhost ? 'Ligado' : 'Desligado'}</span></button>
            <button type="button" className={actionClass} onClick={() => runAction(onBackground)}><ImageIcon size={20} aria-hidden="true"/><span>Fundo da conversa</span></button>
            <button type="button" className={actionClass} onClick={() => runAction(onPaste)}><FileText size={20} aria-hidden="true"/><span>CipherPaste</span></button>
            <div className={separatorClass} />
            <button type="button" className={actionClass} onClick={() => runAction(onRoomSettings)}><Settings size={20} aria-hidden="true"/><span>Configurações da sala</span></button>
          </div>
        </motion.aside>
      </>}
    </AnimatePresence>, document.body,
  );
}
