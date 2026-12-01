import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Plus, AlertTriangle } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';

interface ExpiredScreenProps {
  roomCode: string;
  roomId: string | null;
  ownerId: string | null;
  userId: string | null;
  onCreateNew: () => void;
  onBack: () => void;
  onLeaveRoom: (roomId: string) => Promise<string | null>;
  onDeleteRoom: (roomId: string) => Promise<string | null>;
}

export function ExpiredScreen({ roomCode, roomId, ownerId, userId, onCreateNew, onBack, onLeaveRoom, onDeleteRoom }: ExpiredScreenProps) {
  const [confirmAction, setConfirmAction] = useState<'leave' | 'delete' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const isOwner = Boolean(userId && ownerId === userId);
  const actionLabel = confirmAction === 'delete' ? 'Eliminar sala' : 'Sair da sala';

  const confirm = async () => {
    if (!roomId || !confirmAction || working) {
      setActionError('Não foi possível concluir a ação. Tenta novamente.');
      return;
    }
    setActionError(null);
    setWorking(true);
    try {
      const error = confirmAction === 'delete'
        ? await onDeleteRoom(roomId)
        : await onLeaveRoom(roomId);
      if (error) {
        setActionError(error);
        return;
      }
      setConfirmAction(null);
      onBack();
    } catch {
      setActionError(confirmAction === 'delete'
        ? 'Não foi possível eliminar a sala. Tenta novamente.'
        : 'Não foi possível sair da sala. Tenta novamente.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm text-center"
      >
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Clock size={48} aria-hidden="true" className="mx-auto mb-6 text-cyber-amber" style={{ filter: 'drop-shadow(0 0 8px rgba(255,170,0,0.4))' }} />
        </motion.div>

        <h2 className="mb-2 font-mono text-2xl font-bold tracking-[0.15em] text-cyber-amber" style={{ textShadow: '0 0 8px rgba(255,170,0,0.4)' }}>
          Sala expirada
        </h2>

        <p className="mb-1 font-mono text-xs tracking-widest text-cyber-text-dim">
          A sala <span className="text-cyber-amber">{roomCode}</span>
        </p>
        <p className="mb-6 font-mono text-xs tracking-widest text-cyber-text-dim">
          já não está disponível.
        </p>

        <div className="flex flex-col gap-3">
          <button type="button" onClick={onCreateNew} className="clip-hud-sm flex min-h-11 items-center justify-center gap-2 border border-cyber-green/30 bg-cyber-green/5 px-6 py-3 font-mono text-sm font-bold tracking-widest text-cyber-green transition-colors hover:bg-cyber-green/10 hover:shadow-[0_0_20px_rgba(0,255,157,0.2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <Plus size={16} aria-hidden="true" /> Criar nova sala
          </button>

          {isOwner ? (
            <button type="button" onClick={() => { setActionError(null); setConfirmAction('delete'); }} className="flex min-h-11 items-center justify-center gap-2 rounded border border-cyber-red/40 px-4 py-3 font-mono text-sm font-semibold text-cyber-red hover:bg-cyber-red/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-red">
              <AlertTriangle size={16} aria-hidden="true" /> Eliminar sala
            </button>
          ) : (
            <>
              <button type="button" onClick={() => { setActionError(null); setConfirmAction('leave'); }} className="flex min-h-11 items-center justify-center rounded border border-cyber-border px-4 py-3 font-mono text-sm text-cyber-text hover:bg-cyber-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
                Sair da sala
              </button>
              {ownerId === null && <p className="font-sans text-sm text-cyber-text-dim">Esta sala será eliminada automaticamente.</p>}
            </>
          )}

          <button type="button" onClick={onBack} className="min-h-11 px-4 py-3 font-mono text-sm tracking-widest text-cyber-text-dim transition-colors hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            Voltar ao início
          </button>
        </div>
      </motion.div>

      <ModalShell
        open={confirmAction !== null}
        onClose={() => { if (!working) { setConfirmAction(null); setActionError(null); } }}
        title={`${actionLabel}?`}
        icon={<AlertTriangle size={20} aria-hidden="true" />}
        tone="danger"
        dismissible={!working}
        initialFocusRef={cancelRef}
        footer={<div className="flex gap-3">
          <button ref={cancelRef} type="button" disabled={working} onClick={() => { setConfirmAction(null); setActionError(null); }} className="ds-btn-secondary min-h-11 flex-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Cancelar</button>
          <button type="button" disabled={working} onClick={confirm} className="ds-btn-danger min-h-11 flex-1 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-red">{working ? 'A processar…' : 'Confirmar'}</button>
        </div>}
      >
        <p className="font-sans text-[15px] leading-relaxed text-cyber-text">
          {confirmAction === 'delete'
            ? 'A sala e tudo o que contém serão apagados para sempre. Esta ação não pode ser desfeita.'
            : 'Vais sair desta sala e a tua participação será removida.'}
        </p>
        {actionError && <p role="alert" className="mt-3 font-sans text-sm text-cyber-red">{actionError}</p>}
      </ModalShell>
    </div>
  );
}
