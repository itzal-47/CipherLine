import { ChevronRight, FileText, Info, Bug, MessageSquarePlus, User, UserRoundCog, SlidersHorizontal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type SettingsView = 'menu' | 'geral' | 'sobre' | 'termos' | 'bug' | 'sugestao' | 'conta' | 'perfil';

interface SettingsMenuProps {
  hasAccount: boolean;
  onSelect: (view: SettingsView) => void;
}

const accountItems: { view: SettingsView; icon: LucideIcon; label: string; description: string }[] = [
  { view: 'perfil', icon: User, label: 'Perfil', description: 'O nome e a imagem que aparecem para ti.' },
  { view: 'conta', icon: UserRoundCog, label: 'Conta', description: 'Acesso, sessão e opções da conta.' },
];

const appItems: { view: SettingsView; icon: LucideIcon; label: string; description: string }[] = [
  { view: 'geral', icon: SlidersHorizontal, label: 'Geral', description: 'Aparência, fundo, IA e bloqueio rápido.' },
  { view: 'sobre', icon: Info, label: 'Sobre', description: 'Informações sobre o CipherLine.' },
  { view: 'termos', icon: FileText, label: 'Termos e privacidade', description: 'Consulta os termos e a política de privacidade.' },
  { view: 'bug', icon: Bug, label: 'Reportar um problema', description: 'Conta-nos o que não está a funcionar.' },
  { view: 'sugestao', icon: MessageSquarePlus, label: 'Enviar sugestão', description: 'Partilha uma ideia para melhorar a aplicação.' },
];

export function SettingsMenu({ hasAccount, onSelect }: SettingsMenuProps) {
  return <div className="flex flex-1 flex-col gap-5">
    {hasAccount && <MenuGroup title="A tua conta" items={accountItems} onSelect={onSelect} />}
    <MenuGroup title="Aplicação" items={appItems} onSelect={onSelect} />
    <footer className="mt-auto flex flex-col items-center gap-2 border-t border-cyber-border pt-4 text-center font-sans text-[11px] text-cyber-text-dim">
      <p>CipherLine · versão 1.4.0</p>
      <div className="flex min-h-11 flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <a href="/privacidade.html" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-cyber-text">Privacidade</a>
        <a href="https://www.instagram.com/joseeduardonuma/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:text-cyber-text">Instagram</a>
      </div>
    </footer>
  </div>;
}

function MenuGroup({ title, items, onSelect }: { title: string; items: typeof appItems; onSelect: (view: SettingsView) => void }) {
  return <section>
    <h2 className="mb-2 px-1 font-sans text-[12px] font-semibold text-cyber-text-dim">{title}</h2>
    <div className="divide-y divide-cyber-border overflow-hidden rounded-lg border border-cyber-border bg-cyber-panel/70">
      {items.map(({ view, icon: Icon, label, description }) => <button key={view} type="button" onClick={() => onSelect(view)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-cyber-panel-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-cyber-green">
        <Icon size={19} className="shrink-0 text-cyber-green" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-sans text-[14px] text-cyber-text">{label}</span>
          <span className="mt-0.5 block font-sans text-[13px] leading-5 text-cyber-text-dim">{description}</span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-cyber-text-faint" aria-hidden="true" />
      </button>)}
    </div>
  </section>;
}
