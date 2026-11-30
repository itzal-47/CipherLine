import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Clock, Mic, Plus, Reply, Send, Sparkles, X } from 'lucide-react';
import { AttachmentSheet } from '@/components/chat/AttachmentSheet';
import { computeMenuPosition, type MenuPosition } from '@/lib/menuPosition';
import type { DecodedMessage } from '@/types';

interface ChatComposerProps {
  value: string; onChange: (value: string) => void; onSend: () => void; onVoice: () => void;
  replyTo: DecodedMessage | null; whisperTo: { nickname: string } | null;
  onClearReply: () => void; onClearWhisper: () => void;
  burnLabel: string; onBurnSettings: () => void;
  includeRecentContext: boolean; onIncludeRecentContext: (value: boolean) => void;
  onSelectPrompt: (prompt: string) => void; sending: boolean;
  onImage: () => void; onPoll: () => void; onCapsule: () => void;
}

const prompts = [
  { label: 'RESUMIR CONVERSA', prompt: '@eivorak resume a conversa até aqui' },
  { label: 'CONVIDAR PRO JOGO', prompt: '@eivorak vamos jogar ' },
  { label: 'TRADUZIR', prompt: '@eivorak traduz: ' },
  { label: 'TIRAR UMA DÚVIDA', prompt: '@eivorak ' },
  { label: 'ANALISAR LINK', prompt: '@eivorak o que achas deste link: ' },
];

export function ChatComposer(props: ChatComposerProps) {
  const { value, onChange, onSend, onVoice, replyTo, whisperTo, onClearReply, onClearWhisper, burnLabel,
    onBurnSettings, includeRecentContext, onIncludeRecentContext, onSelectPrompt, sending, onImage, onPoll, onCapsule } = props;
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [eivorakOpen, setEivorakOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const attachmentTriggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);

  useLayoutEffect(() => {
    if (!eivorakOpen || !anchor || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    setMenuPosition(computeMenuPosition({ anchor, menu: rect, viewport: { width: window.innerWidth, height: window.innerHeight }, align: 'right' }));
  }, [eivorakOpen, anchor]);
  useEffect(() => {
    if (!eivorakOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setEivorakOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [eivorakOpen]);

  useLayoutEffect(() => {
    const field = inputRef.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${Math.min(field.scrollHeight, 120)}px`;
  }, [value]);

  return <>
    <div className="relative z-20 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto max-w-2xl">
        {(burnLabel !== 'OFF' || sending) && <div className="mb-2 flex items-center gap-2">
          {burnLabel !== 'OFF' && <button type="button" onClick={onBurnSettings} className="ds-chip-amber inline-flex min-h-11 items-center gap-2" aria-label="Definir temporizador"><Clock size={16} aria-hidden="true" />{burnLabel}</button>}
          {sending && <span role="status" className="font-mono text-xs text-cyber-cyan">A enviar…</span>}
        </div>}
        {replyTo && <div className="ds-glass mb-1 flex min-h-11 items-center gap-2 px-3 py-1"><Reply size={16} className="shrink-0 text-cyber-cyan" aria-hidden="true"/><div className="min-w-0 flex-1"><div className="truncate font-mono text-xs text-cyber-cyan">{replyTo.senderNickname}</div><div className="truncate font-mono text-xs text-cyber-text-dim">{replyTo.plaintext?.slice(0, 80) || '[mensagem]'}</div></div><button type="button" aria-label="Cancelar resposta" onClick={onClearReply} className="flex h-11 w-11 items-center justify-center text-cyber-text-dim"><X size={18} aria-hidden="true"/></button></div>}
        {whisperTo && <div className="ds-glass mb-1 flex min-h-11 items-center gap-2 border-cyber-magenta/30 px-3 py-1"><Sparkles size={16} className="shrink-0 text-cyber-magenta" aria-hidden="true"/><div className="min-w-0 flex-1"><div className="font-mono text-[11px] text-cyber-magenta">SUSSURRO PARA</div><div className="truncate font-mono text-xs text-cyber-magenta">{whisperTo.nickname}</div></div><button type="button" aria-label="Cancelar sussurro" onClick={onClearWhisper} className="flex h-11 w-11 items-center justify-center text-cyber-text-dim"><X size={18} aria-hidden="true"/></button></div>}
        <div className="ds-glass flex items-end gap-0.5 p-1 focus-within:border-cyber-green/50">
          <button ref={attachmentTriggerRef} type="button" aria-label="Anexar ficheiro" onClick={() => setAttachmentsOpen(true)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-cyber-cyan"><Plus size={22} aria-hidden="true"/></button>
          <textarea ref={inputRef} name="message" aria-label="Mensagem" autoComplete="off" rows={1} value={value} maxLength={500} placeholder="Escreve uma mensagem…" className="min-h-11 max-h-[120px] min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent px-0 py-1 font-sans text-base leading-5 text-cyber-text placeholder:text-cyber-text-faint focus:outline-none" onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); onSend(); } }} />
          <div className="relative shrink-0">
            <button type="button" aria-label={`EiVORAK${includeRecentContext ? ' (com conversa recente)' : ''}`} aria-expanded={eivorakOpen} onClick={(event) => { setAnchor(event.currentTarget.getBoundingClientRect()); setMenuPosition(null); setEivorakOpen((open) => !open); }} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded text-cyber-magenta"><Sparkles size={20} aria-hidden="true"/>{includeRecentContext && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-cyber-magenta"/>}</button>
          </div>
          <button type="button" aria-label={value.trim() ? 'Enviar mensagem' : 'Gravar áudio'} onClick={value.trim() ? onSend : onVoice} disabled={sending} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-cyber-green disabled:opacity-40">{value.trim() ? <Send size={20} aria-hidden="true"/> : <Mic size={20} aria-hidden="true"/>}</button>
        </div>
      </div>
    </div>
    <AttachmentSheet open={attachmentsOpen} onClose={() => setAttachmentsOpen(false)} onImage={onImage} onPoll={onPoll} onCapsule={onCapsule} triggerRef={attachmentTriggerRef} />
    {eivorakOpen && <><button type="button" aria-label="Fechar menu EiVORAK" onClick={() => setEivorakOpen(false)} className="fixed inset-0 z-[1090] cursor-default"/><div ref={menuRef} role="menu" className="ds-menu fixed z-[1091] w-60 p-1" style={menuPosition ? { top: menuPosition.top, left: menuPosition.left } : { visibility: 'hidden', top: 0, left: 0 }}><label className="flex min-h-11 items-center gap-2 border-b border-cyber-border px-3 font-mono text-[11px] text-cyber-text-dim"><input type="checkbox" checked={includeRecentContext} onChange={(event) => onIncludeRecentContext(event.target.checked)} className="accent-cyber-magenta"/><span>Incluir conversa recente</span></label>{prompts.map((item) => <button key={item.label} type="button" role="menuitem" className="ds-menu-item" onClick={() => { onSelectPrompt(item.prompt); setEivorakOpen(false); inputRef.current?.focus(); }}>{item.label}</button>)}</div></>}
  </>;
}
