import { useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { ModalShell } from '@/components/ui/ModalShell';

interface AiConsentDialogProps { onAccept: () => void; onCancel: () => void }

export function AiConsentDialog({ onAccept, onCancel }: AiConsentDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  return <ModalShell open onClose={onCancel} title="Consentimento do EiVORAK" icon={<Sparkles size={20} aria-hidden="true" />} tone="ai" initialFocusRef={cancelButtonRef} footer={<div className="flex gap-3"><button type="button" onClick={onAccept} className="ds-btn-primary min-h-11 flex-1">Aceitar</button><button ref={cancelButtonRef} type="button" onClick={onCancel} className="ds-btn-secondary min-h-11 flex-1">Cancelar</button></div>}>
    <p className="mb-4 font-sans text-sm leading-relaxed text-cyber-text">O EiVORAK não tem cifra de ponta a ponta. O que lhe enviares passa em claro pelo nosso servidor e segue para a Groq, o fornecedor de IA. Por defeito enviamos só o teu pedido (e a mensagem a que respondeste). Se escolheres incluir a conversa recente, também as últimas mensagens da sala, incluindo as de outros participantes. Não uses o EiVORAK com informação sensível.</p>
    <a href="/privacidade.html" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-sans text-sm text-cyber-magenta underline underline-offset-4">Política de privacidade</a>
  </ModalShell>;
}
