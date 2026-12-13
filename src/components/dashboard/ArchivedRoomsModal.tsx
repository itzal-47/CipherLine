import { useRef } from 'react';
import { Archive } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';

export interface ArchivedRoomItem {
  id: string;
  name: string;
  preview: string | null;
}

interface ArchivedRoomsModalProps {
  open: boolean;
  rooms: ArchivedRoomItem[];
  onClose: () => void;
  onUnarchive: (roomId: string) => void;
}

export function ArchivedRoomsModal({ open, rooms, onClose, onUnarchive }: ArchivedRoomsModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  return <ModalShell
    open={open}
    onClose={onClose}
    title="Arquivadas"
    icon={<Archive size={20} aria-hidden="true" />}
    size="md"
    initialFocusRef={closeRef}
    footer={<button ref={closeRef} type="button" onClick={onClose} className="ds-btn-secondary min-h-11 w-full font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Fechar</button>}
  >
    {rooms.length === 0 ? <p className="py-4 font-sans text-center text-[14px] text-cyber-text-dim">Não tens salas arquivadas.</p> : <ul className="divide-y divide-cyber-border">
      {rooms.map((room) => <li key={room.id} className="flex min-h-14 items-center gap-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-[14px] text-cyber-text">{room.name}</p>
          {room.preview && <p className="truncate font-sans text-[13px] text-cyber-text-dim">{room.preview}</p>}
        </div>
        <button type="button" onClick={() => onUnarchive(room.id)} className="ds-btn-secondary min-h-11 shrink-0 px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Desarquivar</button>
      </li>)}
    </ul>}
  </ModalShell>;
}
