import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, Lock, MoreVertical, Phone, Users, WifiOff } from 'lucide-react';

interface ChatHeaderProps {
  roomName: string | null;
  roomCode: string;
  roomAvatarUrl: string | null;
  cryptoVersion: number;
  connectionStatus: string;
  onlineCount: number;
  onBack: () => void;
  onParticipants: () => void;
  onCall: () => void;
  onMenu: () => void;
  optionsButtonRef: React.RefObject<HTMLButtonElement>;
}

export function ChatHeader({ roomName, roomCode, roomAvatarUrl, cryptoVersion, connectionStatus, onlineCount, onBack, onParticipants, onCall, onMenu, optionsButtonRef }: ChatHeaderProps) {
  const reduceMotion = useReducedMotion();
  const title = roomName || roomCode;
  const cryptoTitle = cryptoVersion === 2
    ? 'Cifragem versão 2: a chave vem do segredo do convite.'
    : 'Cifragem versão 1: o código da sala é a chave.';
  const initials = roomCode.slice(0, 2).toUpperCase();
  const subtitle = cryptoVersion !== 2
    ? 'Cifra antiga (v1)'
    : onlineCount > 0 ? `Cifrada, ${onlineCount + 1} online` : 'Cifrada, a aguardar participantes';

  return (
    <header className="relative z-20 flex min-w-0 items-center gap-2 border-b border-cyber-border bg-cyber-panel/80 py-[10px] pl-1 pr-2 backdrop-blur-[10px]">
      <button type="button" onClick={onBack} aria-label="Voltar ao painel" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-green/10 hover:text-cyber-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <button type="button" onClick={onParticipants} title={cryptoTitle} aria-label={`${cryptoTitle} Abrir participantes`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
        <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-cyber-green/30 bg-cyber-green/10 font-mono text-[15px] font-semibold text-cyber-green">
          {roomAvatarUrl ? <img src={roomAvatarUrl} alt="" className="h-full w-full object-cover" /> : initials}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-mono text-[15.5px] font-medium text-cyber-text">{title}</span>
          <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap font-mono text-[12px] text-cyber-text-dim">
            {connectionStatus === 'offline' ? <><WifiOff size={13} className="shrink-0 text-cyber-red" aria-hidden="true" /><span className="truncate text-cyber-red">Sem ligação</span></>
              : connectionStatus !== 'connected' ? <motion.span animate={reduceMotion ? undefined : { opacity: [0.4, 1, 0.4] }} transition={reduceMotion ? undefined : { duration: 1.2, repeat: Infinity }} className="flex min-w-0 items-center gap-1.5 text-cyber-amber"><WifiOff size={13} aria-hidden="true" /><span className="truncate">A reconectar…</span></motion.span>
                : <><Lock size={13} className={`shrink-0 ${cryptoVersion === 2 ? 'text-cyber-green' : 'text-cyber-amber'}`} aria-hidden="true" /><span className={`truncate ${cryptoVersion === 2 ? '' : 'text-cyber-amber'}`}>{subtitle}</span><Users size={13} className="shrink-0 text-cyber-text-faint" aria-hidden="true" /></>}
          </span>
        </div>
      </button>
      <button type="button" onClick={onCall} aria-label="Chamada de voz" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-green hover:bg-cyber-green/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Phone size={20} aria-hidden="true" /></button>
      <button ref={optionsButtonRef} type="button" onClick={onMenu} aria-label="Mais opções" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-green/10 hover:text-cyber-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><MoreVertical size={20} aria-hidden="true" /></button>
    </header>
  );
}
