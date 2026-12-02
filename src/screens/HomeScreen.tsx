import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { LogIn, Plus, User } from 'lucide-react';
import { SunSettingsIcon } from '@/components/ui/icons';

interface HomeScreenProps {
  onNavigate: (screen: 'create' | 'join', nickname: string) => void;
  onLogin: () => void;
  isGuest: boolean;
  hasAccount: boolean;
  onOpenSettings?: () => void;
}

export function HomeScreen({ onNavigate, onLogin, isGuest, hasAccount, onOpenSettings }: HomeScreenProps) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const reduceMotion = useReducedMotion();

  const handleNavigate = (screen: 'create' | 'join') => {
    if (!nickname.trim()) {
      setError('Escreve um nome para continuar.');
      return;
    }
    setError('');
    onNavigate(screen, nickname.trim());
  };

  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-5 py-5 sm:px-6">
      {onOpenSettings && (
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Definições"
          className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-md text-cyber-text-dim transition-colors hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"
        >
          <SunSettingsIcon size={22} aria-hidden="true" />
        </button>
      )}

      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
        className="m-auto flex w-full max-w-sm flex-col items-center py-12"
      >
        <header className="mb-8 w-full text-center">
          <h1 className="flex flex-wrap items-center justify-center gap-2 font-mono text-[30px] font-semibold leading-tight tracking-normal text-cyber-text">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-cyber-green" style={{ clipPath: 'polygon(0 0,70% 0,100% 30%,100% 100%,30% 100%,0 70%)' }} />
            <span className="[overflow-wrap:anywhere]">CipherLine</span>
          </h1>
          <p className="mt-2 font-sans text-[15px] leading-relaxed text-cyber-text-dim">
            Conversas cifradas que desaparecem.
          </p>
        </header>

        <section className="ds-glass w-full rounded-lg p-5 sm:p-6">
          <label htmlFor="home-nickname" className="mb-2 block font-sans text-[14px] text-cyber-text">
            Como te chamas?
          </label>
          <input
            id="home-nickname"
            name="nickname"
            type="text"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') handleNavigate('create'); }}
            maxLength={20}
            placeholder="O teu nome nesta conversa"
            autoComplete="off"
            autoFocus={typeof window !== 'undefined' && Boolean(window.matchMedia?.('(min-width: 640px)').matches)}
            className="ds-field w-full text-cyber-text placeholder:text-cyber-text-faint focus:outline-none focus-visible:ring-2 focus-visible:ring-cyber-green/50"
          />
          {error && <p role="alert" className="mt-2 font-sans text-[13px] leading-relaxed text-cyber-red">{error}</p>}

          <div className="mt-5 flex flex-col gap-3">
            <button type="button" onClick={() => handleNavigate('create')} className="ds-btn-primary flex h-12 min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green">
              <Plus size={18} aria-hidden="true" /> Criar sala
            </button>
            <button type="button" onClick={() => handleNavigate('join')} className="ds-btn-secondary flex h-12 min-h-12 w-full items-center justify-center gap-2 font-sans text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green">
              <LogIn size={18} aria-hidden="true" /> Entrar numa sala
            </button>
          </div>

          {!hasAccount && (
            <div className="mt-5 border-t border-cyber-border pt-4">
              <button type="button" onClick={onLogin} className="ds-btn-ghost flex min-h-11 w-full items-center justify-center gap-2 px-2 font-sans text-[13px] text-cyber-text-dim hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">
                <User size={16} aria-hidden="true" />
                <span className="whitespace-nowrap text-center">
                  {isGuest ? 'Criar conta (salas permanentes)' : 'Entrar com a tua conta'}
                </span>
              </button>
            </div>
          )}
        </section>
      </motion.main>

      <footer className="mt-auto py-2 text-center font-sans text-[11px] leading-relaxed text-cyber-text-faint">
        Cifrado no teu dispositivo <span aria-hidden="true">·</span>{' '}
        <a href="/privacidade.html" className="underline decoration-cyber-border underline-offset-2 hover:text-cyber-text-dim">Privacidade</a>
      </footer>
    </div>
  );
}
