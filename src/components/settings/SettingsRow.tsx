import type { ReactNode } from 'react';

export function SettingsRow({ label, description, control, className = '', variant = 'default' }: { label: string; description?: string; control: ReactNode; className?: string; variant?: 'default' | 'stacked' }) {
  return <div className={`flex min-h-11 gap-4 py-2 ${variant === 'stacked' ? 'flex-col items-stretch' : 'items-center justify-between'} ${className}`}>
    <div className="min-w-0 flex-1">
      <p className="font-sans text-[14px] text-cyber-text">{label}</p>
      {description && <p className="mt-0.5 font-sans text-[13px] leading-relaxed text-cyber-text-dim">{description}</p>}
    </div>
    <div className={`flex ${variant === 'stacked' ? 'w-full' : 'shrink-0'} items-center`}>{control}</div>
  </div>;
}
