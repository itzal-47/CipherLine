import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';

interface CapsuleComposerProps {
  open: boolean;
  onCancel: () => void;
  onSend: (text: string, unlockAt: Date) => void;
}

const PRESETS: { label: string; ms: number }[] = [
  { label: '1 hora', ms: 60 * 60 * 1000 },
  { label: '24 horas', ms: 24 * 60 * 60 * 1000 },
  { label: '7 dias', ms: 7 * 24 * 60 * 60 * 1000 },
  { label: '30 dias', ms: 30 * 24 * 60 * 60 * 1000 },
];

export function CapsuleComposer({ open, onCancel, onSend }: CapsuleComposerProps) {
  const [text, setText] = useState('');
  const [selectedMs, setSelectedMs] = useState<number | null>(24 * 60 * 60 * 1000);
  const [customDate, setCustomDate] = useState('');
  const messageRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) return;
    setText('');
    setSelectedMs(24 * 60 * 60 * 1000);
    setCustomDate('');
  }, [open]);

  const getUnlockAt = (): Date | null => {
    if (selectedMs) return new Date(Date.now() + selectedMs);
    if (customDate) {
      const d = new Date(customDate);
      if (d.getTime() > Date.now()) return d;
    }
    return null;
  };

  const unlockAt = getUnlockAt();

  return (
    <ModalShell
      open={open}
      onClose={onCancel}
      title="Cápsula do tempo"
      icon={<Clock size={20} aria-hidden="true" />}
      size="sm"
      initialFocusRef={messageRef}
      footer={<button type="button" onClick={() => unlockAt && text.trim() && onSend(text.trim(), unlockAt)} disabled={!text.trim() || !unlockAt} className="ds-btn-primary w-full disabled:opacity-30">Fechar a cápsula</button>}
    >
      <div className="space-y-4">
        <p className="font-sans text-[13px] leading-relaxed text-cyber-text-dim">A mensagem fica trancada até ao prazo. Ninguém a consegue abrir antes, nem tu: é uma garantia criptográfica da rede drand, não uma regra da app.</p>
        <textarea
          ref={messageRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="O que vai a cápsula guardar…"
          className="ds-field h-auto min-h-28 w-full resize-none px-3 py-2 font-sans text-base leading-relaxed text-cyber-text placeholder:text-cyber-text-faint focus:border-cyber-amber/50 focus:outline-none"
        />
        <section className="space-y-2">
          <h3 className="font-sans text-[13px] text-cyber-text-dim">Abre em</h3>
          <div role="radiogroup" aria-label="Prazo da cápsula" className="grid grid-cols-2 gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                role="radio"
                aria-checked={selectedMs === preset.ms}
                onClick={() => { setSelectedMs(preset.ms); setCustomDate(''); }}
                className={`min-h-11 rounded border px-3 font-sans text-[15px] ${selectedMs === preset.ms ? 'border-cyber-amber/40 bg-cyber-amber/10 text-cyber-amber' : 'border-cyber-border text-cyber-text-dim'}`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <label htmlFor="capsule-custom-date" className="block font-sans text-[13px] text-cyber-text-dim">Ou escolhe uma data</label>
          <input
            id="capsule-custom-date"
            type="datetime-local"
            value={customDate}
            onChange={(e) => { setCustomDate(e.target.value); setSelectedMs(null); }}
            min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
            className="ds-field h-auto min-h-11 w-full px-3 py-2 font-sans text-base text-cyber-text focus:border-cyber-amber/50 focus:outline-none"
          />
          {unlockAt && <p className="font-sans text-[13px] leading-relaxed text-cyber-text-dim">A cápsula abre a {new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }).format(unlockAt)}.</p>}
        </section>
      </div>
    </ModalShell>
  );
}
