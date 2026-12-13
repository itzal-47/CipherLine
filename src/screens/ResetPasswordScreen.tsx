import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Check, Eye, EyeOff, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getPasswordRequirements, isPasswordStrongEnough, translateAuthError } from '@/lib/authErrors';

interface ResetPasswordScreenProps {
  onComplete: () => void;
  onCancel: () => void;
}

export function ResetPasswordScreen({ onComplete, onCancel }: ResetPasswordScreenProps) {
  const reduceMotion = useReducedMotion();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);
  const requirements = getPasswordRequirements(password);

  const submit = async () => {
    setError('');
    if (!password || !confirmation) {
      setError('Preenche todos os campos.');
      return;
    }
    if (password !== confirmation) {
      setError('As palavras-passe não coincidem.');
      return;
    }
    if (!isPasswordStrongEnough(password)) {
      setError('A palavra-passe é fraca. Cumpre pelo menos dois dos requisitos indicados.');
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) setError(translateAuthError(updateError));
      else {
        setUpdated(true);
        window.setTimeout(onComplete, 900);
      }
    } catch (updateError) {
      setError(translateAuthError(updateError));
    } finally {
      setLoading(false);
    }
  };

  return <div className="flex h-full w-full flex-col overflow-y-auto px-5 py-5 sm:px-6">
    <motion.main initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} className="m-auto flex w-full max-w-sm flex-col py-8">
      <header className="mb-6">
        <button type="button" onClick={onCancel} aria-label="Voltar" className="mb-5 flex h-11 w-11 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><ArrowLeft size={20} aria-hidden="true" /></button>
        <h1 className="flex flex-wrap items-center justify-center gap-2 font-mono text-[30px] font-semibold leading-tight text-cyber-text">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-cyber-green" style={{ clipPath: 'polygon(0 0,70% 0,100% 30%,100% 100%,30% 100%,0 70%)' }} />
          <span className="[overflow-wrap:anywhere]">CipherLine</span>
        </h1>
      </header>
      <section className="ds-glass space-y-4 rounded-lg p-5 sm:p-6">
        <h2 className="font-sans text-lg font-semibold text-cyber-text">Definir nova palavra-passe</h2>
        {updated ? <p role="status" className="font-sans text-[14px] text-cyber-green">Palavra-passe atualizada.</p> : <>
          <PasswordInput id="recovery-password" label="Nova palavra-passe" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword((value) => !value)} />
          <div className="space-y-1.5" aria-label="Requisitos da palavra-passe">
            <Requirement ok={requirements.length} text="Mínimo de 8 caracteres" />
            <Requirement ok={requirements.uppercase} text="Uma letra maiúscula" />
            <Requirement ok={requirements.number} text="Um número" />
            <Requirement ok={requirements.symbol} text="Um símbolo" />
          </div>
          <PasswordInput id="recovery-confirmation" label="Confirmar palavra-passe" value={confirmation} onChange={setConfirmation} visible={showConfirmation} onToggle={() => setShowConfirmation((value) => !value)} />
          {error && <p role="alert" className="font-sans text-[13px] leading-relaxed text-cyber-red">{error}</p>}
          <button type="button" disabled={loading} onClick={submit} className="ds-btn-primary flex h-12 min-h-12 w-full items-center justify-center font-sans text-[15px] disabled:opacity-50">{loading ? 'A atualizar…' : 'Atualizar palavra-passe'}</button>
        </>}
        <button type="button" onClick={onCancel} className="ds-btn-secondary min-h-11 w-full font-sans text-sm">Cancelar</button>
      </section>
    </motion.main>
  </div>;
}

function PasswordInput({ id, label, value, onChange, visible, onToggle }: { id: string; label: string; value: string; onChange: (value: string) => void; visible: boolean; onToggle: () => void }) {
  return <div>
    <label htmlFor={id} className="mb-1.5 block font-sans text-[14px] text-cyber-text">{label}</label>
    <div className="relative">
      <input id={id} type={visible ? 'text' : 'password'} autoComplete="new-password" value={value} onChange={(event) => onChange(event.target.value)} className="ds-field w-full pr-12 font-sans text-cyber-text" />
      <button type="button" onClick={onToggle} aria-label={visible ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
    </div>
  </div>;
}

function Requirement({ ok, text }: { ok: boolean; text: string }) {
  return <p className={`flex items-center gap-2 font-sans text-[12px] ${ok ? 'text-cyber-green' : 'text-cyber-text-dim'}`}>
    {ok ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}<span>{text}</span>
  </p>;
}
