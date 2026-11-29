import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock, Trash2, Check, CheckCheck, Reply, UserRound, Pin, Sparkles, BarChart2, FileText } from 'lucide-react';
import { createPortal } from 'react-dom';
import { playDestroySound } from '@/lib/audio';
import { downloadAndDecryptImage } from '@/lib/media';
import { computeMenuPosition } from '@/lib/menuPosition';
import { CapsuleContent } from '@/components/CapsuleContent';
import type { DecodedMessage, Reaction } from '@/types';
import type { RoomCrypto } from '@/lib/roomCrypto';
import type { MediaCredentials } from '@/lib/mediaGateway';

const AudioPlayer = lazy(() => import('@/components/AudioPlayer').then(m => ({ default: m.AudioPlayer })));
const ImageViewer = lazy(() => import('@/components/ImageViewer').then(m => ({ default: m.ImageViewer })));

const QUICK_EMOJIS = ['👍', '🔥', '😂', '😮'];

interface ChatMessageProps {
  message: DecodedMessage;
  rc: RoomCrypto;
  participantId: string;
  mediaCredentials: MediaCredentials;
  isOwner: boolean;
  onDestroy: (id: string) => void;
  onDeleteForMe: (id: string) => void;
  onReact: (messageId: string, emoji: string) => void;
  onReply: (message: DecodedMessage) => void;
  onReplyPrivate: (message: DecodedMessage) => void;
  onWhisper: (message: DecodedMessage) => void;
  onPin: (message: DecodedMessage) => void;
  onScrollToMessage: (messageId: string) => void;
  onVote?: (messageId: string, optionId: string) => void; // NOVO: Para as enquetes
}

export function ChatMessage({ message, rc, participantId, mediaCredentials, isOwner, onDestroy, onDeleteForMe, onReact, onReply, onReplyPrivate, onWhisper, onPin, onScrollToMessage, onVote }: ChatMessageProps) {
  const reduceMotion = useReducedMotion();
  const [displayText, setDisplayText] = useState('');
  const [destroyCountdown, setDestroyCountdown] = useState(0);
  const [showDeleteChoice, setShowDeleteChoice] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 12, left: 12 });
  const [showImageViewer, setShowImageViewer] = useState(false);
  const [thumbUrl, setThumbUrl] = useState('');
  
  // NOVO: Estados para Transcrição e Áudio de 1x
  const [transcription, setTranscription] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);

  useEffect(() => {
    if (message.messageType !== 'image' || !message.storagePath) return;
    let revokeUrl: string | null = null;
    let cancelled = false;
    (async () => {
      try {
        const blob = await downloadAndDecryptImage(message.storagePath!, rc, { messageId: message.id, type: 'image' }, mediaCredentials);
        if (cancelled) return;
        revokeUrl = URL.createObjectURL(blob);
        setThumbUrl(revokeUrl);
      } catch {}
    })();
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [message.id, message.messageType, message.storagePath, rc, mediaCredentials]);

  // Refs para long-press: se estivessem em useState, cada setLongPressTimer
  // forcava re-render desnecessario e o timer perdia-se entre renders.
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Flag para o onClick saber que o long-press acabou de disparar
  // (evita que o click sintetico do browser feche o menu que abrimos).
  const longPressFiredRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const deleteChoiceRef = useRef<HTMLDivElement>(null);
  const firstMenuItemRef = useRef<HTMLButtonElement>(null);
  const firstDeleteChoiceRef = useRef<HTMLButtonElement>(null);
  const hadActionsRef = useRef(false);
  const destroyTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Flag para nao chamar onDestroy repetidamente em cada tick de 200ms.
  const destroyFiredRef = useRef(false);

  useLayoutEffect(() => {
    if (!showActions || !bubbleRef.current || !menuRef.current) return;
    const updatePosition = () => {
      if (!bubbleRef.current || !menuRef.current) return;
      const anchor = bubbleRef.current.getBoundingClientRect();
      const menu = menuRef.current.getBoundingClientRect();
      const visualViewport = window.visualViewport;
      const viewport = {
        width: visualViewport?.width ?? window.innerWidth,
        height: visualViewport?.height ?? window.innerHeight,
      };
      const position = computeMenuPosition({
        anchor,
        menu,
        viewport,
        align: message.isOwn ? 'right' : 'left',
      });
      setMenuPosition({
        top: position.top + (visualViewport?.offsetTop ?? 0),
        left: position.left + (visualViewport?.offsetLeft ?? 0),
      });
    };

    updatePosition();
    firstMenuItemRef.current?.focus();
    window.addEventListener('resize', updatePosition);
    window.visualViewport?.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.visualViewport?.removeEventListener('resize', updatePosition);
    };
  }, [showActions, message.isOwn]);

  useEffect(() => {
    if (showActions) {
      hadActionsRef.current = true;
      const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setShowActions(false);
      };
      const closeOnScroll = (event: Event) => {
        if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
        setShowActions(false);
      };
      const closeOnVisualViewportScroll = () => setShowActions(false);
      window.addEventListener('keydown', closeOnEscape);
      window.addEventListener('scroll', closeOnScroll, true);
      window.visualViewport?.addEventListener('scroll', closeOnVisualViewportScroll);
      return () => {
        window.removeEventListener('keydown', closeOnEscape);
        window.removeEventListener('scroll', closeOnScroll, true);
        window.visualViewport?.removeEventListener('scroll', closeOnVisualViewportScroll);
      };
    }
    if (hadActionsRef.current) {
      bubbleRef.current?.focus();
      hadActionsRef.current = false;
    }
  }, [showActions]);

  useEffect(() => {
    if (showDeleteChoice) {
      firstDeleteChoiceRef.current?.focus();
      const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setShowDeleteChoice(false);
      };
      window.addEventListener('keydown', closeOnEscape);
      return () => window.removeEventListener('keydown', closeOnEscape);
    }
    if (deleteChoiceRef.current) bubbleRef.current?.focus();
  }, [showDeleteChoice]);

  const burnSeconds = message.burnConfig?.seconds ?? 0;
  const hasBurn = burnSeconds > 0;
  const isAudio = message.messageType === 'audio';
  const isImage = message.messageType === 'image';
  const isCapsule = message.messageType === 'capsule';
  const isPoll = message.messageType === 'poll';

  const isWhisper = !!message.targetParticipantId;
  const canReadWhisper = !isWhisper || message.isOwn || message.targetParticipantId === participantId;

  useEffect(() => {
    if (message.state !== 'decoded' || message.destroyAt === null || !hasBurn) return;

    // Usa destroyAt real (vem do banco ou do envio), nao o tempo desde o mount.
    // Isto garante que uma mensagem antiga restaurada do banco nao ganha
    // um countdown novo: se ja passou do prazo, dispara imediatamente.
    const destroyAt = message.destroyAt;
    const computeRemaining = () => Math.max(0, Math.ceil((destroyAt - Date.now()) / 1000));

    destroyFiredRef.current = false;
    const initialRemaining = computeRemaining();
    setDestroyCountdown(initialRemaining);

    if (initialRemaining <= 0) {
      // Mensagem antiga: expira logo, sem esperar 200ms
      destroyFiredRef.current = true;
      playDestroySound();
      onDestroy(message.id);
      return;
    }

    const tick = () => {
      const remaining = computeRemaining();
      setDestroyCountdown(remaining);
      // Guard: mesmo que o interval corra varias vezes, so dispara uma vez
      if (remaining <= 0 && !destroyFiredRef.current) {
        destroyFiredRef.current = true;
        if (destroyTimerRef.current) {
          clearInterval(destroyTimerRef.current);
          destroyTimerRef.current = null;
        }
        playDestroySound();
        onDestroy(message.id);
      }
    };
    destroyTimerRef.current = setInterval(tick, 200);
    return () => {
      if (destroyTimerRef.current) {
        clearInterval(destroyTimerRef.current);
        destroyTimerRef.current = null;
      }
    };
  }, [message.state, message.destroyAt]);

  useEffect(() => {
    if (message.state === 'decoded' && !displayText) setDisplayText(message.plaintext);
  }, [message.state, message.plaintext]);

  if (message.state === 'destroyed') return null;

  if (!canReadWhisper) {
    return (
      <div className={`flex min-w-0 ${message.isOwn ? 'justify-end' : 'justify-start'}`}>
        <div className="clip-hud-sm border border-cyber-magenta/30 bg-cyber-magenta/5 px-4 py-3 text-cyber-magenta/60 flex items-center gap-2">
          <Lock size={14} aria-hidden="true" />
          <span className="font-mono text-[11px]">Sussurro para @{message.senderNickname} (privado)</span>
        </div>
      </div>
    );
  }

  const handleClick = () => {
    // Se o long-press acabou de disparar, o click sintetico que o browser
    // emite ao soltar o dedo NAO deve fechar o menu que o long-press abriu.
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
    }
  };

  const confirmDeleteForEveryone = () => { setShowDeleteChoice(false); playDestroySound(); onDestroy(message.id); };
  const confirmDeleteForMe = () => { setShowDeleteChoice(false); onDeleteForMe(message.id); };

  const handleLongPressStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (message.state !== 'decoded') return;
    if ((event.target as HTMLElement).closest('button, a, input, audio')) return;
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    longPressTimerRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      setShowActions(true);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(10);
      longPressTimerRef.current = null;
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) cancelLongPress();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (message.state !== 'decoded' || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    setShowActions(true);
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    if (items.length === 0) return;
    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : currentIndex < 0
          ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
          : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[nextIndex]?.focus();
  };

  const readByNames = message.readBy.map((r) => r.participant_id).filter((id) => id !== message.senderId);

  const renderDecodedContent = () => {
    if (isAudio && message.storagePath) {
      return (
        <div className="min-w-0 flex flex-col gap-2">
          <Suspense fallback={<span className="font-mono text-[11px] text-cyber-text-dim">A carregar…</span>}>
            <AudioPlayer 
              storagePath={message.storagePath} 
              rc={rc} mediaCredentials={mediaCredentials} messageId={message.id}
              durationSeconds={message.durationSeconds} 
              isScrambled={false} 
              onDecode={() => {}} 
              onPlay={() => {}}
            />
          </Suspense>
          
          {/* Botão de Transcrição */}
          {!transcription && !message.isOwn && (
            <button 
              onClick={(e) => { e.stopPropagation(); setIsTranscribing(true); setTimeout(() => { setIsTranscribing(false); setTranscription("EiVORAK: A transcrição de áudio será ativada no próximo passo."); }, 2000); }}
              disabled={isTranscribing}
              className="flex min-h-11 items-center gap-1 font-mono text-[11px] text-cyber-cyan/80 hover:text-cyber-cyan transition-colors w-fit"
            >
              <FileText size={14} aria-hidden="true" /> {isTranscribing ? 'A transcrever…' : 'Transcrever áudio'}
            </button>
          )}
          {transcription && (
            <div className="mt-1 border-l-2 border-cyber-cyan/30 bg-cyber-cyan/5 px-2 py-1">
              <p className="font-sans text-[12px] text-cyber-text-dim italic">“{transcription}”</p>
            </div>
          )}
        </div>
      );
    }

    if (isImage && message.storagePath) {
      return (<div className="relative min-w-0"><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative overflow-hidden clip-hud-sm"><button type="button" aria-label="Abrir imagem da mensagem" onClick={(e) => { e.stopPropagation(); setShowImageViewer(true); }} className="block min-h-11 w-full"><img src={thumbUrl} alt="" width="320" height="256" className="max-h-64 w-full cursor-pointer object-cover" /></button></motion.div></div>);
    }

    if (isCapsule) return <CapsuleContent message={message} rc={rc} />;

    if (isPoll && message.pollData) {
      return (
        <div className="min-w-0 w-full max-w-xs">
              <div className="mb-2 flex items-center gap-2 font-mono text-[11px] text-cyber-cyan">
            <BarChart2 size={12} aria-hidden="true" /> Enquete
          </div>
          <p className="mb-3 font-sans text-[15.5px] font-bold text-cyber-text">{message.pollData.question}</p>
          <div className="space-y-2">
            {message.pollData.options.map((opt) => {
              const totalVotes = message.pollData!.options.reduce((acc, o) => acc + o.votes.length, 0);
              const myVote = opt.votes.includes(participantId);
              const percent = totalVotes === 0 ? 0 : Math.round((opt.votes.length / totalVotes) * 100);
              
              return (
                <button 
                  key={opt.id}
                  onClick={(e) => { e.stopPropagation(); if(onVote) onVote(message.id, opt.id); }}
                  className={`relative min-h-11 w-full overflow-hidden text-left clip-hud-sm border px-3 py-2 text-[12px] font-mono transition-colors ${
                    myVote ? 'border-cyber-green/50 text-cyber-green' : 'border-cyber-border text-cyber-text-dim hover:border-cyber-cyan/50'
                  }`}
                >
                  <div className="absolute inset-0 bg-cyber-green/10 transition-all" style={{ width: `${percent}%` }} />
                  <div className="relative z-10 flex justify-between items-center">
                    <span>{opt.text}</span>
                    <span className="text-[11px] opacity-80">{percent}%</span>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] font-mono text-cyber-text-faint text-right">
            {message.pollData.options.reduce((acc, o) => acc + o.votes.length, 0)} votos
          </p>
        </div>
      );
    }

    return (<div className="relative min-w-0"><p className="min-w-0 break-words whitespace-pre-wrap font-sans text-[15.5px] leading-[1.38] text-cyber-text" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>{displayText || message.plaintext}</p></div>);
  };

  return (
    <motion.div layout={!reduceMotion} initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, filter: 'blur(8px)', scale: 0.9 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className={`flex min-w-0 ${message.isOwn ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex min-w-0 max-w-[80%] flex-col ${message.isOwn ? 'items-end' : 'items-start'}`}>
        {(!message.isOwn || isWhisper) && <div className={`mb-1 flex items-center gap-1.5 ${message.isOwn ? 'mr-1 justify-end' : 'ml-1'}`}>
            {!message.isOwn && <>
            {message.senderAvatarUrl && <img src={message.senderAvatarUrl} alt="" className="h-4 w-4 rounded-full object-cover" />}
            <span className="break-all font-mono text-[11.5px] text-cyber-green">{message.senderDisplayName || message.senderNickname}</span>
            </>}
            {isWhisper && <span className="ml-2 rounded border border-cyber-magenta/30 px-1 font-mono text-[11px] text-cyber-magenta">Sussurro</span>}
        </div>}
        
        <div className="relative">
          <motion.div
            ref={bubbleRef}
            onClick={handleClick}
            onContextMenu={(e) => { if (message.state === 'decoded') { e.preventDefault(); setShowActions(true); } }}
            onPointerDown={handleLongPressStart}
            onPointerMove={handlePointerMove}
            onPointerUp={cancelLongPress}
            onPointerCancel={cancelLongPress}
            onPointerLeave={cancelLongPress}
            onKeyDown={handleKeyDown}
            role="group"
            aria-label={`Mensagem de ${message.senderDisplayName || message.senderNickname}`}
            aria-haspopup="menu"
            tabIndex={0}
            className={`ds-message-anchor relative min-w-0 cursor-pointer overflow-hidden ${message.isOwn ? 'ds-bubble ds-bubble-mine' : 'ds-bubble'}`}
          >
            {message.isPinned && <Pin size={12} aria-hidden="true" className="absolute top-2 right-2 text-cyber-amber" />}
            {message.aiGenerated && <div className="mb-2 font-mono text-[11px] text-cyber-magenta">EiVORAK, pedido por {message.senderNickname}{message.aiContextIncluded ? ' · com contexto da conversa' : ''}</div>}
            {message.state === 'decoded' && message.replyToMessageId && message.replyToSenderNickname && (
              <button aria-label={`Saltar para a resposta de ${message.replyToSenderNickname}`} onClick={(e) => { e.stopPropagation(); onScrollToMessage(message.replyToMessageId!); }} className="mb-2 min-h-11 w-full border-l-2 border-cyber-cyan/40 bg-cyber-cyan/5 px-3 py-1.5 text-left transition-colors hover:bg-cyber-cyan/10">
                <div className="font-mono text-[11px] text-cyber-cyan/80">{message.replyToSenderNickname}</div>
                <div className="truncate font-mono text-[11px] text-cyber-text-dim">{message.replyToPlaintext || '[mensagem]'}</div>
              </button>
            )}

            {message.state === 'decoded' && renderDecodedContent()}
            {(message.state === 'scrambled' || message.state === 'decoding') && (
              <div className="font-mono text-[11px] text-cyber-text-dim">A decifrar a mensagem…</div>
            )}

            {message.state === 'decoded' && hasBurn && message.destroyAt !== null && (
              <div className="mt-2 flex items-center gap-1.5 text-cyber-amber">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="shrink-0 -rotate-90">
                  <circle cx="8" cy="8" r="6.5" fill="none" stroke="rgb(var(--cyber-amber) / 0.25)" strokeWidth="2" />
                  <circle cx="8" cy="8" r="6.5" fill="none" stroke="rgb(var(--cyber-amber))" strokeWidth="2" strokeDasharray={2 * Math.PI * 6.5} strokeDashoffset={2 * Math.PI * 6.5 * (1 - Math.min(1, destroyCountdown / burnSeconds))} strokeLinecap="round" />
                </svg>
                <span className="shrink-0 font-mono text-[11.5px] tabular-nums">some em {String(Math.floor(destroyCountdown / 60)).padStart(2, '0')}:{String(destroyCountdown % 60).padStart(2, '0')}</span>
              </div>
            )}

            {message.reactions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {message.reactions.slice(-6).map((r: Reaction, i: number) => (
                  <motion.span key={`${r.id}-${i}`} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-sm">{r.emoji}</motion.span>
                ))}
              </div>
            )}

          </motion.div>
          <div className={`mt-1 flex items-center gap-1 font-mono text-[11px] text-cyber-text-dim ${message.isOwn ? 'justify-end' : 'justify-start'}`}>
            {message.isOwn && message.state === 'decoded' && (
              readByNames.length > 0
                ? <><CheckCheck size={13} aria-hidden="true" /><span>Lida</span></>
                : <><Check size={13} aria-hidden="true" /><span>Enviada</span></>
            )}
            <time dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' })}</time>
          </div>
        </div>
      </div>
      {showImageViewer && isImage && message.storagePath && (<Suspense fallback={null}><ImageViewer storagePath={message.storagePath} rc={rc} mediaCredentials={mediaCredentials} messageId={message.id} onClose={() => setShowImageViewer(false)} /></Suspense>)}
      {showDeleteChoice && createPortal(<>
        <button type="button" aria-label="Fechar diálogo de apagar mensagem" onClick={() => setShowDeleteChoice(false)} className="ds-menu-backdrop fixed inset-0 z-[10000]" />
        <div ref={deleteChoiceRef} role="dialog" aria-modal="true" aria-label="Apagar mensagem" className="ds-menu ds-glass fixed left-1/2 top-1/2 z-[10001] w-[280px] max-w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2">
          <button ref={firstDeleteChoiceRef} aria-label="Apagar só para mim" onClick={confirmDeleteForMe} className="ds-menu-item">Apagar só para mim</button>
          <button aria-label="Apagar para todos" onClick={confirmDeleteForEveryone} className="ds-menu-item text-cyber-red">Apagar para todos</button>
          <button aria-label="Cancelar eliminação" onClick={() => setShowDeleteChoice(false)} className="ds-menu-item text-cyber-text-dim">Cancelar</button>
        </div>
      </>, document.body)}
      {showActions && createPortal(
        <>
          <button type="button" aria-label="Fechar menu da mensagem" onClick={() => setShowActions(false)} className="ds-menu-backdrop fixed inset-0 z-[10000] cursor-default" />
          <div
            ref={menuRef}
            role="menu"
            aria-label="Ações da mensagem"
            onKeyDown={handleMenuKeyDown}
            className="ds-menu fixed z-[10001]"
            style={{ top: menuPosition.top, left: menuPosition.left }}
          >
            <div className="flex gap-1 border-b border-cyber-border p-1" aria-label="Reações">
              {QUICK_EMOJIS.map((emoji) => (
                <button key={emoji} type="button" role="menuitem" aria-label={`Reagir com ${emoji}`} className="ds-menu-reaction" onClick={() => { onReact(message.id, emoji); setShowActions(false); }}>{emoji}</button>
              ))}
            </div>
            <button ref={firstMenuItemRef} type="button" role="menuitem" aria-label="Responder" className="ds-menu-item" onClick={() => { onReply(message); setShowActions(false); }}><Reply size={19} aria-hidden="true" /> Responder</button>
            {!message.isOwn && <button type="button" role="menuitem" aria-label="Sussurrar" className="ds-menu-item" onClick={() => { onWhisper(message); setShowActions(false); }}><Sparkles size={19} aria-hidden="true" /> Sussurrar</button>}
            {!message.isOwn && <button type="button" role="menuitem" aria-label="Responder em privado" className="ds-menu-item" onClick={() => { onReplyPrivate(message); setShowActions(false); }}><UserRound size={19} aria-hidden="true" /> Responder em privado</button>}
            {isOwner && <button type="button" role="menuitem" aria-label={message.isPinned ? 'Desafixar' : 'Fixar na sala'} className="ds-menu-item" onClick={() => { onPin(message); setShowActions(false); }}><Pin size={19} aria-hidden="true" /> {message.isPinned ? 'Desafixar' : 'Fixar na sala'}</button>}
            {message.isOwn && <button type="button" role="menuitem" aria-label="Apagar" className="ds-menu-item text-cyber-red" onClick={() => { setShowActions(false); setShowDeleteChoice(true); }}><Trash2 size={19} aria-hidden="true" /> Apagar</button>}
          </div>
        </>,
        document.body,
      )}
    </motion.div>
  );
}
