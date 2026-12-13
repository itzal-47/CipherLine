import { useRef } from 'react';
import { Search, UserPlus, Users } from 'lucide-react';
import type { UserProfile } from '@/types';
import { ModalShell } from '@/components/ui/ModalShell';

interface AddFriendModalProps {
  open: boolean;
  query: string;
  results: UserProfile[];
  imageUrls: Record<string, string>;
  addingUserId: string | null;
  feedback: { type: 'error' | 'success'; message: string } | null;
  onQueryChange: (value: string) => void;
  onSearch: () => void;
  onAdd: (userId: string) => void;
  onClose: () => void;
}

export function AddFriendModal({ open, query, results, imageUrls, addingUserId, feedback, onQueryChange, onSearch, onAdd, onClose }: AddFriendModalProps) {
  const queryRef = useRef<HTMLInputElement>(null);

  return <ModalShell
    open={open}
    onClose={onClose}
    title="Adicionar amigo"
    icon={<UserPlus size={20} aria-hidden="true" />}
    size="md"
    initialFocusRef={queryRef}
    footer={<button type="button" onClick={onClose} className="ds-btn-secondary min-h-11 w-full font-sans text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green">Fechar</button>}
  >
    <form onSubmit={(event) => { event.preventDefault(); onSearch(); }} className="space-y-2">
      <label htmlFor="add-friend-query" className="block font-sans text-[14px] text-cyber-text">Nome de utilizador</label>
      <div className="flex gap-2">
        <input ref={queryRef} id="add-friend-query" name="username" type="text" autoComplete="off" spellCheck={false} value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="ID ou alcunha…" className="ds-field min-w-0 flex-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green" />
        <button type="submit" className="ds-btn-secondary flex min-h-11 shrink-0 items-center gap-2 px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><Search size={16} aria-hidden="true" />Pesquisar</button>
      </div>
    </form>
    {feedback && <p role={feedback.type === 'error' ? 'alert' : 'status'} aria-live="polite" className={`mt-3 font-sans text-[13px] leading-relaxed ${feedback.type === 'error' ? 'text-cyber-red' : 'text-cyber-green'}`}>{feedback.message}</p>}
    {results.length > 0 && <ul className="mt-4 max-h-60 divide-y divide-cyber-border overflow-y-auto">
      {results.map((user) => <li key={user.id} className="flex min-h-14 items-center gap-3 py-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyber-border bg-cyber-panel">
          {user.avatar_path && imageUrls[user.avatar_path] ? <img src={imageUrls[user.avatar_path]} alt="" width={36} height={36} className="h-full w-full object-cover" /> : <Users size={16} className="text-cyber-text-dim" aria-hidden="true" />}
        </div>
        <p className="min-w-0 flex-1 truncate font-sans text-[14px] text-cyber-text">{user.display_name || user.nickname}</p>
        <button type="button" onClick={() => onAdd(user.id)} disabled={addingUserId !== null} className="ds-btn-primary min-h-11 shrink-0 px-3 font-sans text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green disabled:opacity-50">{addingUserId === user.id ? 'A adicionar…' : 'Adicionar'}</button>
      </li>)}
    </ul>}
  </ModalShell>;
}
