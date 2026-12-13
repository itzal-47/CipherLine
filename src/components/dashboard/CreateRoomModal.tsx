import { useRef } from 'react';
import { Hash, Lock, Plus } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';

interface CreateRoomModalProps {
  open: boolean;
  onClose: () => void;
  onCreateRoom: () => void;
  onJoinByCode: () => void;
}

export function CreateRoomModal({ open, onClose, onCreateRoom, onJoinByCode }: CreateRoomModalProps) {
  const createRef = useRef<HTMLButtonElement>(null);

  return <ModalShell
    open={open}
    onClose={onClose}
    title="Criar sala"
    icon={<Plus size={20} aria-hidden="true" />}
    initialFocusRef={createRef}
    footer={<button type="button" onClick={onClose} className="ds-btn-secondary min-h-11 w-full font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Cancelar</button>}
  >
    <div className="space-y-2">
      <button ref={createRef} type="button" onClick={onCreateRoom} className="ds-btn-primary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Hash size={17} aria-hidden="true" />Criar sala</button>
      <button type="button" onClick={onJoinByCode} className="ds-btn-secondary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Lock size={17} aria-hidden="true" />Entrar por código</button>
    </div>
  </ModalShell>;
}
