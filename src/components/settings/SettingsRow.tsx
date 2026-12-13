import type { ReactNode } from 'react';

export function SettingsRow({ label, description, control, className = '' }: { label: string; description?: string; control: ReactNode; className?: string }) {
  return <div className={`flex min-h-11 items-center justify-between gap-4 py-2 ${className}`}>
    <div className="min-w-0 flex-1">
      <p className="font-sans text-[14px] text-cyber-text">{label}</p>
      {description && <p className="mt-0.5 font-sans text-[13px] leading-relaxed text-cyber-text-dim">{description}</p>}
    </div>
    <div className="flex shrink-0 items-center">{control}</div>
  </div>;
}
