import { useEffect, useRef, useState } from 'react';
import { Lock, QrCode, Share2 } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';
import { buildInviteUrl } from '@/lib/cryptoV2';
import { renderInviteQrSvg } from '@/lib/inviteQr';

interface InviteSheetProps {
  open: boolean;
  roomCode: string;
  secret: string;
  onClose: () => void;
}

type QrState = 'idle' | 'loading' | 'ready' | 'error';

export function InviteSheet({ open, roomCode, secret, onClose }: InviteSheetProps) {
  const [qrState, setQrState] = useState<QrState>('idle');
  const [qrSvg, setQrSvg] = useState('');
  const [feedback, setFeedback] = useState('');
  const primaryActionRef = useRef<HTMLButtonElement>(null);
  const isMountedRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isMountedRef.current = open;
    if (!open) {
      setQrSvg('');
      setQrState('idle');
      setFeedback('');
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    }
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [open]);

  const copyInvite = async () => {
    if (!open || !isMountedRef.current) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard indisponível');
      await navigator.clipboard.writeText(buildInviteUrl(window.location.origin, roomCode, secret));
      if (!isMountedRef.current) return;
      setFeedback('Copiado');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setFeedback(''), 2000);
    } catch {
      if (isMountedRef.current) setFeedback('Não foi possível copiar o convite.');
    }
  };

  const shareInvite = async () => {
    if (!open || !isMountedRef.current) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'CipherLine',
          text: 'Entra na minha sala cifrada',
          url: buildInviteUrl(window.location.origin, roomCode, secret),
        });
        return;
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError') return;
      }
    }
    if (!isMountedRef.current) return;
    await copyInvite();
  };

  const showQr = async () => {
    if (!open || !isMountedRef.current) return;
    if (qrState === 'ready') {
      setQrSvg('');
      setQrState('idle');
      return;
    }
    setQrState('loading');
    setFeedback('');
    try {
      const svg = await renderInviteQrSvg(buildInviteUrl(window.location.origin, roomCode, secret));
      if (!isMountedRef.current) return;
      setQrSvg(svg);
      setQrState('ready');
    } catch {
      if (isMountedRef.current) setQrState('error');
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Convidar para a sala"
      icon={<Share2 size={20} aria-hidden="true" />}
      size="md"
      initialFocusRef={primaryActionRef}
    >
      <div className="space-y-4">
        <div className="rounded border border-cyber-border bg-cyber-panel/60 px-4 py-3">
          <p className="mb-1 font-sans text-[13px] text-cyber-text-dim">Código da sala</p>
          <p className="break-all font-mono text-xl font-bold tracking-wider text-cyber-text" translate="no">{roomCode}</p>
        </div>

        <div className="space-y-3">
          <button ref={primaryActionRef} type="button" onClick={shareInvite} className="ds-btn-primary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px]">
            <Share2 size={18} aria-hidden="true" /> Partilhar convite
          </button>
          <button type="button" onClick={copyInvite} className="ds-btn-secondary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px]">
            Copiar link
          </button>
          <button type="button" onClick={showQr} disabled={qrState === 'loading'} className="ds-btn-secondary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px] disabled:opacity-60">
            <QrCode size={18} aria-hidden="true" /> {qrState === 'ready' ? 'Ocultar QR' : qrState === 'loading' ? 'A gerar QR…' : 'Mostrar QR'}
          </button>
        </div>

        <p aria-live="polite" className={`min-h-5 text-center font-sans text-[13px] ${feedback.startsWith('Não foi possível') ? 'text-cyber-red' : 'text-cyber-green'}`}>{feedback}</p>
        <p className="flex items-start gap-2 font-sans text-[13px] leading-relaxed text-cyber-amber">
          <Lock size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          Quem tiver este link entra na sala. Partilha-o só com quem confias.
        </p>

        {qrState === 'loading' && <p role="status" className="text-center font-sans text-[13px] text-cyber-text-dim">A gerar QR…</p>}
        {qrState === 'error' && <p role="alert" className="text-center font-sans text-[13px] text-cyber-red">Não foi possível gerar o QR</p>}
        {qrState === 'ready' && qrSvg && (
          <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center bg-white p-3" role="img" aria-label="Código QR do convite">
            <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`} alt="" width="236" height="236" className="h-full w-full" />
          </div>
        )}
      </div>
    </ModalShell>
  );
}
