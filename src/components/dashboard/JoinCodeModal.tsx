import { useRef } from 'react';
import { LockKeyhole } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';

interface JoinCodeModalProps {
  open: boolean;
  code: string;
  error: string | null;
  onCodeChange: (value: string) => void;
  onJoin: () => void;
  onClose: () => void;
}

export function JoinCodeModal({ open, code, error, onCodeChange, onJoin, onClose }: JoinCodeModalProps) {
  const codeRef = useRef<HTMLInputElement>(null);

  return <ModalShell
    open={open}
    onClose={onClose}
    title="Entrar por código"
    icon={<LockKeyhole size={20} aria-hidden="true" />}
    initialFocusRef={codeRef}
    footer={<div className="flex gap-2">
      <button type="button" onClick={onClose} className="ds-btn-secondary min-h-11 flex-1 font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Cancelar</button>
      <button type="button" onClick={onJoin} disabled={!code.trim()} className="ds-btn-primary min-h-11 flex-1 font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green disabled:opacity-40">Entrar</button>
    </div>}
  >
    <label htmlFor="join-room-code" className="mb-2 block font-sans text-[14px] text-cyber-text">Código da sala</label>
    <input ref={codeRef} id="join-room-code" name="room-code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(event) => onCodeChange(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onJoin(); } }} placeholder="Ex.: ABC123…" maxLength={12} className="ds-field w-full font-mono text-[16px] uppercase tracking-wide focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green" />
    {error && <p role="alert" className="mt-3 font-sans text-[13px] leading-relaxed text-cyber-red">{error}</p>}
  </ModalShell>;
}
