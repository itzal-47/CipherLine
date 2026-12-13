import { useRef } from 'react';
import { AlertTriangle, Camera, Check, Instagram, LogOut, Mail, Phone, User } from 'lucide-react';
import type { UserProfile } from '@/types';
import { ModalShell } from '@/components/ui/ModalShell';
import type { SettingsView } from './SettingsMenu';

interface SettingsOtherViewsProps {
  view: SettingsView;
  profile: UserProfile | null;
  profileDisplayName: string;
  setProfileDisplayName: (value: string) => void;
  profileAvatarUrl: string;
  onPickAvatar: () => void;
  profileSaving: boolean;
  profileSaved: boolean;
  onSaveProfile: () => void;
  accountEmail: string;
  feedbackSent: boolean;
  feedbackText: string;
  setFeedbackText: (value: string) => void;
  feedbackEmail: string;
  setFeedbackEmail: (value: string) => void;
  onSubmitFeedback: (type: 'bug' | 'suggestion') => void;
  onSignOut: () => void;
  deleteConfirm: boolean;
  setDeleteConfirm: (value: boolean) => void;
  deleting: boolean;
  deleteError: string;
  onDeleteAccount: () => void;
  deletePhrase: string;
  setDeletePhrase: (value: string) => void;
  onCloseDeleteModal: () => void;
  deletePhraseIsValid: boolean;
}

export function SettingsOtherViews(props: SettingsOtherViewsProps) {
  const deleteCancelRef = useRef<HTMLButtonElement>(null);
  const { view, profile } = props;
  if (view === 'perfil' && profile) return <div className="ds-glass space-y-4 rounded-lg p-4">
    <p className="font-sans text-[13px] leading-relaxed text-cyber-text-dim">A imagem e o nome de perfil são opcionais. O teu perfil só aparece nas salas onde ativares essa opção.</p>
    <div className="flex items-center gap-4">
      <div className="flex shrink-0 flex-col items-center gap-1">
        <button type="button" onClick={props.onPickAvatar} aria-label="Escolher imagem de perfil" className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-cyber-border bg-cyber-panel-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
          {props.profileAvatarUrl ? <img src={props.profileAvatarUrl} alt="Pré-visualização da imagem de perfil" className="h-full w-full object-cover" /> : <User size={24} aria-hidden="true" />}
          <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border border-cyber-bg bg-cyber-panel text-cyber-green"><Camera size={13} aria-hidden="true" /></span>
        </button>
        <button type="button" onClick={props.onPickAvatar} className="ds-btn-ghost min-h-11 px-2 font-sans text-[12px]">Alterar imagem</button>
      </div>
      <div className="min-w-0 flex-1">
        <label htmlFor="settings-profile-name" className="mb-1 block font-sans text-[14px] text-cyber-text">Nome de perfil</label>
        <input id="settings-profile-name" type="text" value={props.profileDisplayName} onChange={(event) => props.setProfileDisplayName(event.target.value)} maxLength={40} placeholder={profile.nickname} className="ds-field w-full" />
      </div>
    </div>
    <button type="button" onClick={props.onSaveProfile} disabled={props.profileSaving} className="ds-btn-primary min-h-12 w-full font-sans text-[15px] disabled:opacity-50">
      {props.profileSaved ? <><Check size={16} className="mr-2 inline" aria-hidden="true" />Guardado</> : props.profileSaving ? 'A guardar…' : 'Guardar perfil'}
    </button>
  </div>;

  if (view === 'sobre') return <div className="space-y-4">
    <section className="ds-glass rounded-lg p-5 text-center">
      <h2 className="font-mono text-xl font-semibold text-cyber-text">CipherLine</h2>
      <p className="mt-1 font-sans text-[13px] text-cyber-text-dim">Chat cifrado e efémero</p>
    </section>
    <section className="ds-glass rounded-lg p-4">
      <h2 className="mb-3 font-sans text-[14px] font-semibold text-cyber-text">Criado por</h2>
      <p className="font-sans text-[15px] text-cyber-text">José Eduardo Numa Canjo</p>
      <p className="mb-3 font-sans text-[13px] text-cyber-text-dim">CEO · EiVORAK</p>
      <div className="flex flex-col gap-2 font-sans text-[13px]">
        <a href="https://www.instagram.com/joseeduardonuma/" target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 text-cyber-green hover:text-cyber-text"><Instagram size={16} aria-hidden="true" />Instagram · @joseeduardonuma</a>
        <a href="mailto:Edivaldotc16@gmail.com" className="flex min-h-11 items-center gap-2 text-cyber-cyan hover:text-cyber-green"><Mail size={16} aria-hidden="true" />Edivaldotc16@gmail.com</a>
        <p className="flex min-h-11 items-center gap-2 text-cyber-text-dim"><Phone size={16} aria-hidden="true" />973 900 858 · 956 498 238</p>
      </div>
    </section>
  </div>;

  if (view === 'termos') return <section className="ds-glass space-y-3 rounded-lg p-4 font-sans text-[13px] leading-relaxed text-cyber-text-dim">
    <p><span className="font-semibold text-cyber-text">1. Natureza do serviço.</span> O CipherLine é uma aplicação de conversas cifradas e efémeras. As mensagens podem desaparecer conforme definido em cada sala.</p>
    <p><span className="font-semibold text-cyber-text">2. Responsabilidade.</span> És responsável pelo conteúdo que envias. Não uses a aplicação para atividades ilegais, assédio ou partilha de conteúdo prejudicial.</p>
    <p><span className="font-semibold text-cyber-text">3. Privacidade.</span> O conteúdo das mensagens é cifrado no teu dispositivo antes de ser enviado; o servidor não recebe o texto original.</p>
    <p><span className="font-semibold text-cyber-text">4. Conta.</span> Podes eliminar a tua conta em Definições → Conta. Isso remove o teu acesso às salas persistentes associadas ao perfil.</p>
    <p><span className="font-semibold text-cyber-text">5. Disponibilidade.</span> O serviço é fornecido tal como está, sem garantias de disponibilidade contínua.</p>
    <a href="/privacidade.html" className="inline-flex min-h-11 items-center underline underline-offset-2 text-cyber-green">Ler a política completa</a>
  </section>;

  if (view === 'bug' || view === 'sugestao') return <section className="ds-glass space-y-3 rounded-lg p-4">
    {props.feedbackSent ? <p role="status" className="py-6 text-center font-sans text-[14px] text-cyber-green">Enviado. Obrigado!</p> : <>
      <label htmlFor="settings-feedback" className="block font-sans text-[14px] text-cyber-text">{view === 'bug' ? 'Descreve o problema' : 'Conta-nos a tua ideia'}</label>
      <textarea id="settings-feedback" value={props.feedbackText} onChange={(event) => props.setFeedbackText(event.target.value)} rows={5} className="ds-field h-auto min-h-32 w-full resize-y py-3" placeholder={view === 'bug' ? 'O que aconteceu?' : 'O que gostarias de ver na aplicação?'} />
      <label htmlFor="settings-feedback-email" className="block font-sans text-[14px] text-cyber-text">E-mail para resposta <span className="text-cyber-text-dim">(opcional)</span></label>
      <input id="settings-feedback-email" type="email" autoComplete="email" value={props.feedbackEmail} onChange={(event) => props.setFeedbackEmail(event.target.value)} className="ds-field w-full" />
      <button type="button" onClick={() => props.onSubmitFeedback(view === 'bug' ? 'bug' : 'suggestion')} disabled={!props.feedbackText.trim()} className="ds-btn-primary min-h-12 w-full font-sans text-[15px] disabled:opacity-40">Enviar</button>
    </>}
  </section>;

  if (view === 'conta' && profile) return <div className="space-y-4">
    <section className="ds-glass rounded-lg p-4">
      <p className="font-sans text-[13px] text-cyber-text-dim">Sessão iniciada com</p>
      <p className="mt-1 break-all font-sans text-[15px] text-cyber-text">{props.accountEmail}</p>
    </section>
    <button type="button" onClick={props.onSignOut} className="ds-btn-secondary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px]"><LogOut size={17} aria-hidden="true" />Terminar sessão</button>
    <section className="ds-glass rounded-lg border-cyber-red/30 p-4">
      <div className="mb-2 flex items-center gap-2 text-cyber-red"><AlertTriangle size={17} aria-hidden="true" /><h2 className="font-sans text-[14px] font-semibold">Eliminar conta</h2></div>
      <button type="button" onClick={() => props.setDeleteConfirm(true)} className="ds-btn-danger min-h-12 w-full font-sans text-[14px]">Eliminar conta</button>
    </section>
    <ModalShell open={props.deleteConfirm} onClose={props.onCloseDeleteModal} title="Eliminar a tua conta?" tone="danger" icon={<AlertTriangle size={19} aria-hidden="true" />} initialFocusRef={deleteCancelRef} footer={<div className="flex gap-2">
      <button ref={deleteCancelRef} type="button" onClick={props.onCloseDeleteModal} className="ds-btn-secondary min-h-11 flex-1 font-sans text-[14px]">Cancelar</button>
      <button type="button" onClick={props.onDeleteAccount} disabled={!props.deletePhraseIsValid || props.deleting} className="ds-btn-danger min-h-11 flex-1 font-sans text-[14px] disabled:opacity-50">{props.deleting ? 'A eliminar…' : 'Eliminar conta'}</button>
    </div>}>
      <div className="space-y-3">
        <p className="font-sans text-[14px] leading-relaxed text-cyber-text-dim">Esta ação é permanente. A tua conta e os teus dados de perfil são apagados. As salas permanentes que criaste ficam sem dono, mas não são eliminadas automaticamente.</p>
        <label htmlFor="delete-account-confirmation" className="block font-sans text-[14px] text-cyber-text">Escreve ELIMINAR para continuar</label>
        <input id="delete-account-confirmation" type="text" autoComplete="off" value={props.deletePhrase} onChange={(event) => props.setDeletePhrase(event.target.value)} className="ds-field w-full" />
        {props.deleteError && <p role="alert" className="font-sans text-[13px] leading-relaxed text-cyber-red">{props.deleteError}</p>}
      </div>
    </ModalShell>
  </div>;

  return null;
}
