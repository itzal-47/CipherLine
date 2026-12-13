import { useRef } from 'react';
import { Camera, Mic, Square, X } from 'lucide-react';
import type { Story } from '@/types';
import { ModalShell } from '@/components/ui/ModalShell';

interface StoryCreatorModalProps {
  open: boolean; editing: boolean; text: string; file: File | null; burnTrigger: Story['burn_trigger']; unlockAt: string;
  recording: boolean; recordDuration: number; saving: boolean; error: string | null;
  onTextChange: (value: string) => void; onFileChange: (file: File | null) => void; onRemoveFile: () => void;
  onBurnTriggerChange: (value: Story['burn_trigger']) => void; onUnlockAtChange: (value: string) => void;
  onStartRecording: () => void; onStopRecording: () => void; onClose: () => void; onSave: () => void;
}

export function StoryCreatorModal(props: StoryCreatorModalProps) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const canPublish = Boolean(props.text.trim() || props.file);
  return <ModalShell open={props.open} onClose={props.onClose} title={props.editing ? 'Editar story' : 'Nova story'} icon={<Camera size={20} aria-hidden="true" />} size="md" initialFocusRef={textRef} footer={<div className="flex gap-2">
    <button type="button" onClick={props.onClose} className="ds-btn-secondary min-h-11 flex-1 font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Cancelar</button>
    <button type="button" onClick={props.onSave} disabled={!canPublish || props.saving} className="ds-btn-primary min-h-11 flex-1 font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green disabled:opacity-40">{props.saving ? 'A publicar…' : props.editing ? 'Guardar' : 'Publicar'}</button>
  </div>}>
    <div className="space-y-4">
      <textarea ref={textRef} value={props.text} onChange={(event) => props.onTextChange(event.target.value)} placeholder="O que estás a pensar?" rows={3} className="ds-field h-auto min-h-28 w-full resize-y py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green" />
      <div className="flex flex-wrap gap-2">
        <label className="ds-btn-secondary flex min-h-11 cursor-pointer items-center gap-2 px-3 font-sans text-[13px] focus-within:outline focus-within:outline-2 focus-within:outline-cyber-green"><Camera size={17} aria-hidden="true" />Imagem<input type="file" accept="image/*" className="sr-only" onChange={(event) => props.onFileChange(event.target.files?.[0] || null)} /></label>
        {!props.recording ? <button type="button" onClick={props.onStartRecording} className="ds-btn-secondary flex min-h-11 items-center gap-2 px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Mic size={17} aria-hidden="true" />Gravar áudio</button> : <div className="flex min-h-11 w-full items-center gap-3 rounded border border-cyber-red/40 bg-cyber-red/10 px-3">
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-cyber-red" />
          <span className="font-sans text-[13px] text-cyber-red">A gravar… {props.recordDuration} s</span>
          <button type="button" onClick={props.onStopRecording} className="ds-btn-secondary ml-auto min-h-11 px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-red"><Square size={15} aria-hidden="true" />Parar</button>
        </div>}
      </div>
      {props.file && <div className="flex min-h-11 items-center gap-2">
        <p className="min-w-0 flex-1 truncate font-sans text-[13px] text-cyber-text-dim">{props.file.name}</p>
        <button type="button" onClick={props.onRemoveFile} className="ds-btn-ghost min-h-11 px-2 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><X size={15} aria-hidden="true" />Remover</button>
      </div>}
      <div className="space-y-2">
        <div>
          <label htmlFor="story-burn-trigger" className="mb-1 block font-sans text-[14px] text-cyber-text">Quando desaparece</label>
          <select id="story-burn-trigger" value={props.burnTrigger} onChange={(event) => props.onBurnTriggerChange(event.target.value as Story['burn_trigger'])} className="ds-field w-full font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <option value="none">Em 24 horas</option><option value="after_first_view">Após a 1.ª visualização</option><option value="after_reaction">Após uma reação</option>
          </select>
          <p className="mt-1 font-sans text-[13px] leading-relaxed text-cyber-text-dim">Escolhe quando a story deixa de estar disponível.</p>
        </div>
        <div>
          <label htmlFor="story-unlock-at" className="mb-1 block font-sans text-[14px] text-cyber-text">Desbloquear mais tarde (opcional)</label>
          <input id="story-unlock-at" type="datetime-local" value={props.unlockAt} onChange={(event) => props.onUnlockAtChange(event.target.value)} className="ds-field w-full font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green" />
          <p className="mt-1 font-sans text-[13px] leading-relaxed text-cyber-text-dim">Define a data e a hora em que a story fica disponível.</p>
        </div>
      </div>
      {props.error && <p role="alert" className="font-sans text-[13px] leading-relaxed text-cyber-red">{props.error}</p>}
    </div>
  </ModalShell>;
}
