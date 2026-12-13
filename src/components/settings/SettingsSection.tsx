import type { ReactNode } from 'react';

export function SettingsSection({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return <section className={`ds-glass rounded-lg p-4 sm:p-5 ${className}`}>
    <h2 className="mb-3 font-sans text-[14px] font-semibold text-cyber-text">{title}</h2>
    {children}
  </section>;
}
