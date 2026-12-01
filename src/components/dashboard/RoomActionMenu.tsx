import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, BellOff, Bell, Check, Circle, Copy, LogOut, Pin, PinOff, Trash2 } from 'lucide-react';
import { computeMenuPosition } from '@/lib/menuPosition';
import { getUnreadMenuLabel } from '@/lib/unread';

interface RoomActionMenuProps {
  anchor: DOMRect;
  roomCode: string;
  unreadCount: number;
  markedUnread: boolean;
  isPinned: boolean;
  isMuted: boolean;
  isSystemRoom: boolean;
  isOwner: boolean;
  onClose: () => void;
  onToggleUnread: () => void;
  onPin: () => void;
  onMute: () => void;
  onArchive: () => void;
  onLeave: () => void;
  onDelete: () => void;
}

export function RoomActionMenu(props: RoomActionMenuProps) {
  const { anchor, onClose } = props;
  const menuRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ top: 12, left: 12 });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const updatePosition = () => {
      const rect = menu.getBoundingClientRect();
      const visualViewport = window.visualViewport;
      const next = computeMenuPosition({ anchor, menu: rect, viewport: { width: visualViewport?.width ?? window.innerWidth, height: visualViewport?.height ?? window.innerHeight }, margin: 12, gap: 8, align: 'right' });
      setPosition({ top: next.top + (visualViewport?.offsetTop ?? 0), left: next.left + (visualViewport?.offsetLeft ?? 0) });
    };
    updatePosition();
    firstItemRef.current?.focus({ preventScroll: true });
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } };
    const closeOnScroll = (event: Event) => { if (event.target instanceof Node && menu.contains(event.target)) return; onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('scroll', closeOnScroll, true);
    window.addEventListener('resize', onClose);
    window.visualViewport?.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('scroll', closeOnScroll, true);
      window.removeEventListener('resize', onClose);
      window.visualViewport?.removeEventListener('resize', onClose);
    };
  }, [anchor, onClose]);

  const run = (action: () => void) => { action(); props.onClose(); };
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(props.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* Permissão de cópia indisponível. */ }
  };
  const navigate = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
    event.preventDefault(); items[next]?.focus();
  };
  const item = (label: string, icon: React.ReactNode, action: () => void, ref?: React.Ref<HTMLButtonElement>, danger = false) => (
    <button ref={ref} type="button" role="menuitem" className={`ds-menu-item ${danger ? 'text-cyber-red' : ''}`} onClick={() => run(action)}>
      <span aria-hidden="true" className="flex h-[18px] w-[18px] items-center justify-center">{icon}</span><span>{label}</span>
    </button>
  );

  return createPortal(<>
    <button type="button" aria-label="Fechar menu da sala" className="ds-menu-backdrop fixed inset-0 z-[1098]" onClick={props.onClose} onContextMenu={(event) => event.preventDefault()} />
    <div ref={menuRef} role="menu" aria-label="Acções da sala" onKeyDown={navigate} className="ds-menu fixed z-[1099]" style={{ top: position.top, left: position.left, width: 248 }}>
      {item(getUnreadMenuLabel(props.unreadCount, props.markedUnread), props.unreadCount > 0 || props.markedUnread ? <Check size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />, props.onToggleUnread, firstItemRef)}
      {item(props.isPinned ? 'Desafixar' : 'Fixar', props.isPinned ? <PinOff size={18} aria-hidden="true" /> : <Pin size={18} aria-hidden="true" />, props.onPin)}
      {item(props.isMuted ? 'Ativar som' : 'Silenciar', props.isMuted ? <Bell size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />, props.onMute)}
      {!props.isSystemRoom && item('Arquivar', <Archive size={18} aria-hidden="true" />, props.onArchive)}
      <button type="button" role="menuitem" className="ds-menu-item" onClick={() => void copyCode()}>
        <span aria-hidden="true" className="flex h-[18px] w-[18px] items-center justify-center">{copied ? <Check size={18} /> : <Copy size={18} />}</span><span aria-live="polite">{copied ? 'Copiado' : 'Copiar código da sala'}</span>
      </button>
      <div role="separator" className="mx-3 border-t border-cyber-border" />
      {!props.isSystemRoom && (props.isOwner
        ? item('Eliminar sala', <Trash2 size={18} aria-hidden="true" />, props.onDelete, undefined, true)
        : item('Sair da sala', <LogOut size={18} aria-hidden="true" />, props.onLeave))}
    </div>
  </>, document.body);
}
