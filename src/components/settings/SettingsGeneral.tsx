import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { hasPin, setPin, clearPin } from '@/lib/pin';
import { grantAiConsent, revokeAiConsent } from '@/lib/aiConsent';
import type { ThemeMode } from '@/lib/themeMode';
import type { UserProfile } from '@/types';
import { SettingsRow } from './SettingsRow';
import { SettingsSection } from './SettingsSection';

type AppTheme = 'default' | 'overide';
type DashBgMode = 'default' | 'clean';

interface SettingsGeneralProps {
  profile: UserProfile | null;
  theme: AppTheme;
  onSetTheme: (theme: AppTheme) => void;
  mode: ThemeMode;
  onSetMode: (mode: ThemeMode) => void;
  aiConsentActive: boolean;
  onAiConsentChange: (active: boolean) => void;
  dashBgUrl: string | null;
  dashBgMode: DashBgMode;
  dashBgApplyToChats: boolean;
  dashBgSaving: boolean;
  bgError: string;
  onChooseImage: () => void;
  onResetImage: () => void;
  onToggleApplyToChats: () => void;
  onSetDashBgMode: (mode: DashBgMode) => void;
}

export function SettingsGeneral(props: SettingsGeneralProps) {
  const [pinValue, setPinValue] = useState('');
  const [pinExists, setPinExists] = useState(() => hasPin());
  const [pinStatus, setPinStatus] = useState('');
  const [pinError, setPinError] = useState('');
  const themeOptions: { value: AppTheme; label: string }[] = [
    { value: 'default', label: 'Verde Matrix' },
    { value: 'overide', label: 'Holograma vibrante' },
  ];
  const modeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'dark', label: 'Escuro' },
    { value: 'light', label: 'Claro' },
    { value: 'auto', label: 'Sistema' },
  ];

  const savePin = async () => {
    setPinError('');
    setPinStatus('');
    if (pinValue.length !== 4) {
      setPinError('O PIN tem de ter 4 dígitos.');
      return;
    }
    try {
      await setPin(pinValue);
      setPinValue('');
      setPinExists(true);
      setPinStatus('PIN guardado.');
    } catch {
      setPinError('Não foi possível guardar o PIN. Tenta outra vez.');
    }
  };

  const removePin = () => {
    try {
      clearPin();
      setPinExists(false);
      setPinValue('');
      setPinError('');
      setPinStatus('PIN removido.');
    } catch {
      setPinError('Não foi possível remover o PIN. Tenta outra vez.');
      setPinStatus('');
    }
  };

  return <div className="space-y-4">
    <SettingsSection title="Aparência">
      <SettingsRow variant="stacked" label="Modo de apresentação" description="Escolhe como a aplicação acompanha a luz do ambiente." control={
        <div className="flex w-full flex-wrap gap-1 rounded-md border border-cyber-border bg-cyber-panel p-1" role="radiogroup" aria-label="Modo de apresentação">
          {modeOptions.map(({ value, label }) => <button key={value} type="button" role="radio" aria-checked={props.mode === value} onClick={() => props.onSetMode(value)} className={`min-h-11 rounded px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green ${props.mode === value ? 'bg-cyber-green/15 text-cyber-text' : 'text-cyber-text-dim hover:text-cyber-text'}`}>{label}</button>)}
        </div>
      } />
      <div className="mt-3 border-t border-cyber-border pt-3">
        <SettingsRow variant="stacked" label="Cor da aplicação" description="Escolhe a paleta principal." control={
          <div className="flex w-full flex-col gap-1 rounded-md border border-cyber-border bg-cyber-panel p-1" role="radiogroup" aria-label="Cor da aplicação">
            {themeOptions.map(({ value, label }) => <button key={value} type="button" role="radio" aria-checked={props.theme === value} onClick={() => props.onSetTheme(value)} className={`min-h-11 rounded px-3 text-left font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green ${props.theme === value ? 'bg-cyber-green/15 text-cyber-text' : 'text-cyber-text-dim hover:text-cyber-text'}`}>{label}</button>)}
          </div>
        } />
      </div>
    </SettingsSection>

    {props.profile && <SettingsSection title="Fundo do painel">
      <SettingsRow label="Imagem de fundo" description="Define uma imagem para o ecrã inicial." control={
        props.dashBgUrl ? <img src={props.dashBgUrl} alt="Pré-visualização do fundo do painel" className="h-16 w-16 rounded-md border border-cyber-border object-cover" /> : <div className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-cyber-border text-cyber-text-faint" aria-label="Sem imagem de fundo"><ImageIcon size={20} aria-hidden="true" /></div>
      } />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={props.onChooseImage} disabled={props.dashBgSaving} className="ds-btn-secondary min-h-11 px-4 font-sans text-[14px] disabled:opacity-50">{props.dashBgSaving ? 'A guardar…' : 'Escolher imagem'}</button>
        <button type="button" onClick={props.onResetImage} disabled={props.dashBgSaving || !props.dashBgUrl || !props.profile?.dashboard_bg_path} className="ds-btn-ghost min-h-11 px-4 font-sans text-[14px] disabled:opacity-40">Repor</button>
      </div>
      {props.bgError && <p role="alert" className="mt-3 font-sans text-[13px] leading-relaxed text-cyber-red">{props.bgError}</p>}
      {props.dashBgUrl && <div className="mt-4 border-t border-cyber-border pt-3">
        <p className="mb-2 font-sans text-[13px] text-cyber-text-dim">Apresentação do fundo</p>
        <div className="flex gap-2" role="radiogroup" aria-label="Apresentação do fundo">
          {([{ value: 'default', label: 'Normal' }, { value: 'clean', label: 'Sem filtro' }] as const).map(({ value, label }) => <button key={value} type="button" role="radio" aria-checked={props.dashBgMode === value} onClick={() => props.onSetDashBgMode(value)} className={`min-h-11 flex-1 rounded-md border px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green ${props.dashBgMode === value ? 'border-cyber-green/50 bg-cyber-green/10 text-cyber-green' : 'border-cyber-border text-cyber-text-dim'}`}>{label}</button>)}
        </div>
      </div>}
      <div className="mt-3 border-t border-cyber-border pt-2">
        <SettingsRow label="Aplicar também às conversas" description="Usa esta imagem como fundo nas conversas." control={<Switch checked={props.dashBgApplyToChats} onChange={props.onToggleApplyToChats} label="Aplicar também às conversas" />} />
      </div>
    </SettingsSection>}

    <SettingsSection title="EiVORAK">
      <SettingsRow label="Recursos de inteligência artificial" description={props.aiConsentActive ? 'Ligado: podes usar os recursos de IA; o texto escolhido é enviado ao serviço EiVORAK após o teu consentimento.' : 'Desligado: os recursos de IA não são usados e nenhum texto é enviado ao serviço EiVORAK.'} control={<Switch checked={props.aiConsentActive} onChange={(value) => { if (value) grantAiConsent(); else revokeAiConsent(); props.onAiConsentChange(value); }} label="Permitir recursos de inteligência artificial" />} />
    </SettingsSection>

    <SettingsSection title="Bloqueio rápido">
      <p className="mb-3 font-sans text-[13px] leading-relaxed text-cyber-text-dim">Define um PIN de 4 dígitos para bloquear rapidamente o acesso à conversa neste dispositivo.</p>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="PIN de 4 dígitos" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pinValue} onChange={(event) => { setPinValue(event.target.value.replace(/\D/g, '').slice(0, 4)); setPinError(''); setPinStatus(''); }} placeholder={pinExists ? '••••' : 'PIN'} className="ds-field min-w-[120px] flex-1 text-center font-mono tracking-[0.25em]" />
        <button type="button" onClick={savePin} className="ds-btn-primary h-11 min-h-11 px-4 font-sans text-[14px]">Definir PIN</button>
        {pinExists && <button type="button" onClick={removePin} className="ds-btn-ghost min-h-11 px-4 font-sans text-[14px] text-cyber-red hover:text-cyber-red">Remover PIN</button>}
      </div>
      {pinError && <p role="alert" className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-red">{pinError}</p>}
      {pinStatus && <p role="status" className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-green">{pinStatus}</p>}
    </SettingsSection>
  </div>;
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)} className={`flex h-11 w-12 items-center rounded-full border px-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green ${checked ? 'justify-end border-cyber-green/60 bg-cyber-green/20' : 'justify-start border-cyber-border bg-cyber-panel'}`}>
    <span aria-hidden="true" className={`h-5 w-5 rounded-full ${checked ? 'bg-cyber-green' : 'bg-cyber-text-faint'}`} />
  </button>;
}
