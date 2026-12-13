import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Check, Eye, EyeOff, Ghost, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getPasswordRequirements, isPasswordStrongEnough, translateAuthError } from '@/lib/authErrors';

interface LoginScreenProps {
  onBack: () => void;
  onGuest: () => void;
  onAuthSuccess: () => void;
}

type Mode = 'signin' | 'signup';

// Verificação por e-mail: a decidir (ver backlog)
export function LoginScreen({ onBack, onGuest, onAuthSuccess }: LoginScreenProps) {
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<'form' | 'reset' | 'sent'>('form');
  const requirements = getPasswordRequirements(password);

  const submit = async () => {
    setError('');
    if (!email.trim() || !password || (mode === 'signup' && !confirmPassword)) {
      setError('Preenche todos os campos.');
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setError('As palavras-passe não coincidem.');
      return;
    }
    if (mode === 'signup' && !isPasswordStrongEnough(password)) {
      setError('A palavra-passe é fraca. Cumpre pelo menos dois dos requisitos indicados.');
      return;
    }

    setLoading(true);
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) {
        setError(translateAuthError(result.error));
      } else {
        onAuthSuccess();
      }
    } catch (authError) {
      setError(translateAuthError(authError));
    } finally {
      setLoading(false);
    }
  };

  const sendReset = async () => {
    setError('');
    if (!email.trim()) {
      setError('Preenche todos os campos.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (resetError) setError(translateAuthError(resetError));
      else setView('sent');
    } catch (resetError) {
      setError(translateAuthError(resetError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto px-5 py-5 sm:px-6">
      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
        className="m-auto flex w-full max-w-sm flex-col py-8"
      >
        <header className="mb-6">
          <button type="button" onClick={onBack} aria-label="Voltar" className="mb-5 flex h-11 w-11 items-center justify-center rounded-md text-cyber-text-dim hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <h1 className="flex flex-wrap items-center justify-center gap-2 font-mono text-[30px] font-semibold leading-tight text-cyber-text">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-cyber-green" style={{ clipPath: 'polygon(0 0,70% 0,100% 30%,100% 100%,30% 100%,0 70%)' }} />
            <span className="[overflow-wrap:anywhere]">CipherLine</span>
          </h1>
        </header>

        {view === 'sent' ? (
          <section className="ds-glass rounded-lg p-5 text-center sm:p-6">
            <p className="font-sans text-[15px] leading-relaxed text-cyber-text">Se existir uma conta com este e-mail, enviámos um link para definires uma nova palavra-passe.</p>
            <button type="button" onClick={() => { setView('form'); setError(''); }} className="ds-btn-primary mt-5 min-h-12 w-full font-sans text-[15px]">Voltar a entrar</button>
          </section>
        ) : (
          <>
            {view === 'form' && <div role="tablist" aria-label="Acesso à conta" className="mb-4 flex rounded-lg border border-cyber-border bg-cyber-panel p-1">
              {(['signin', 'signup'] as const).map((item) => (
                <button key={item} type="button" role="tab" aria-selected={mode === item} onClick={() => { setMode(item); setError(''); }} className={`min-h-11 flex-1 rounded-md px-3 font-sans text-sm ${mode === item ? 'bg-cyber-green/15 text-cyber-text' : 'text-cyber-text-dim hover:text-cyber-text'}`}>
                  {item === 'signin' ? 'Entrar' : 'Criar conta'}
                </button>
              ))}
            </div>}

            <section className="ds-glass space-y-4 rounded-lg p-5 sm:p-6">
              <div>
                <label htmlFor="auth-email" className="mb-1.5 block font-sans text-[14px] text-cyber-text">E-mail</label>
                <input id="auth-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} className="ds-field w-full font-sans text-cyber-text" />
              </div>

              {view === 'reset' ? <>
                <p className="font-sans text-[13px] leading-relaxed text-cyber-text-dim">Enviaremos um link para definires uma nova palavra-passe.</p>
                <button type="button" disabled={loading} onClick={sendReset} className="ds-btn-primary min-h-12 w-full font-sans text-[15px] disabled:opacity-50">{loading ? 'A enviar…' : 'Enviar link'}</button>
                <button type="button" onClick={() => { setView('form'); setError(''); }} className="ds-btn-ghost min-h-11 w-full font-sans text-sm">Voltar a entrar</button>
              </> : <>
                <PasswordField id="auth-password" label="Palavra-passe" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword((value) => !value)} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
                {mode === 'signup' && <>
                  <div className="space-y-1.5" aria-label="Requisitos da palavra-passe">
                    <Requirement ok={requirements.length} text="Mínimo de 8 caracteres" />
                    <Requirement ok={requirements.uppercase} text="Uma letra maiúscula" />
                    <Requirement ok={requirements.number} text="Um número" />
                    <Requirement ok={requirements.symbol} text="Um símbolo" />
                  </div>
                  <PasswordField id="auth-confirm-password" label="Confirmar palavra-passe" value={confirmPassword} onChange={setConfirmPassword} visible={showConfirm} onToggle={() => setShowConfirm((value) => !value)} autoComplete="new-password" />
                </>}
                {error && <p role="alert" className="font-sans text-[13px] leading-relaxed text-cyber-red">{error}</p>}
                <button type="button" disabled={loading} onClick={submit} className="ds-btn-primary flex h-12 min-h-12 w-full items-center justify-center font-sans text-[15px] disabled:opacity-50">{loading ? (mode === 'signin' ? 'A entrar…' : 'A criar conta…') : (mode === 'signin' ? 'Entrar' : 'Criar conta')}</button>
                {mode === 'signin' && <button type="button" onClick={() => { setView('reset'); setError(''); }} className="ds-btn-ghost min-h-11 w-full font-sans text-sm">Esqueci-me da palavra-passe</button>}
                {mode === 'signup' && <p className="text-center font-sans text-[11px] leading-relaxed text-cyber-text-faint">Ao criar conta aceitas a <a href="/privacidade.html" className="underline underline-offset-2">Política de Privacidade</a>.</p>}
              </>}
            </section>
          </>
        )}

        {view !== 'sent' && <div className="mt-5 border-t border-cyber-border pt-4">
          <button type="button" onClick={onGuest} className="ds-btn-secondary flex min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px]"><Ghost size={17} aria-hidden="true" />Continuar como convidado</button>
        </div>}
        {view === 'reset' && error && <p role="alert" className="mt-3 font-sans text-[13px] text-cyber-red">{error}</p>}
      </motion.main>
    </div>
  );
}

function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete }: { id: string; label: string; value: string; onChange: (value: string) => void; visible: boolean; onToggle: () => void; autoComplete: string }) {
  return <div>
    <label htmlFor={id} className="mb-1.5 block font-sans text-[14px] text-cyber-text">{label}</label>
    <div className="relative">
      <input id={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)} className="ds-field w-full pr-12 font-sans text-cyber-text" />
      <button type="button" onClick={onToggle} aria-label={visible ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded text-cyber-text-dim hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
    </div>
  </div>;
}

function Requirement({ ok, text }: { ok: boolean; text: string }) {
  return <p className={`flex items-center gap-2 font-sans text-[12px] ${ok ? 'text-cyber-green' : 'text-cyber-text-dim'}`}>
    {ok ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}<span>{text}</span>
  </p>;
}
