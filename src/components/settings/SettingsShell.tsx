import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

export function SettingsShell({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return <div className="fixed inset-0 z-[70] flex flex-col bg-cyber-bg text-cyber-text">
    <header className="flex min-h-16 shrink-0 items-center gap-3 border-b border-cyber-border px-4 py-2">
      <button type="button" onClick={onBack} aria-label="Voltar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-cyber-text-dim transition-colors hover:bg-cyber-panel hover:text-cyber-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green">
        <ArrowLeft size={20} aria-hidden="true" />
      </button>
      <h1 className="font-sans text-lg font-semibold">{title}</h1>
    </header>
    <main className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col">{children}</div>
    </main>
  </div>;
}
