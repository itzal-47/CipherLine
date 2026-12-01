import { useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Story, StoryGroup } from '@/types';
import { formatActiveStoriesCount, formatMyStoriesCount, getStoryGroupTimes, splitStoryGroupsBySeen } from '@/lib/storyDisplay';

interface StoriesScreenProps {
  storyGroups: StoryGroup[];
  myStories: Story[];
  imageUrls: Record<string, string>;
  seenStoryIds: Set<string>;
  onBack: () => void;
  onOpenGroup: (group: StoryGroup) => void;
  onAddStory: () => void;
  onOpenMine: () => void;
  isLoading?: boolean;
  hasError?: boolean;
}

export function StoriesScreen({ storyGroups, myStories, imageUrls, seenStoryIds, onBack, onOpenGroup, onAddStory, onOpenMine, isLoading = false, hasError = false }: StoriesScreenProps) {
  const reduceMotion = useReducedMotion();
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const otherStoryCount = storyGroups.reduce((total, group) => total + group.stories.length, 0);
  const activeCount = myStories.length + otherStoryCount;
  const { unseen, seen } = splitStoryGroupsBySeen(storyGroups, seenStoryIds);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  const renderGroupCard = (group: StoryGroup, isSeen = false) => {
    const latestStory = group.stories[group.stories.length - 1];
    const storyImage = latestStory?.media_type === 'image' && latestStory.media_path ? imageUrls[latestStory.media_path] : undefined;
    const times = getStoryGroupTimes(group);
    const label = `Story de ${group.profile.nickname}, ${times.age}, ${times.timeLeft}`;
    const avatarUrl = group.profile.avatar_path ? imageUrls[group.profile.avatar_path] : undefined;
    return <button key={group.user_id} type="button" aria-label={label} onClick={() => onOpenGroup(group)} className={`ds-glass relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-lg p-3 text-left hover:border-cyber-green/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green ${isSeen ? 'opacity-65' : ''}`}>
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-cyber-green/20 via-cyber-panel/80 to-cyber-bg/90" />
      {storyImage && <><img src={storyImage} alt="" width={320} height={200} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /><span aria-hidden="true" className="absolute inset-0 bg-black/55" /></>}
      <span aria-hidden="true" className="absolute inset-0 bg-cyber-bg/20" />
      <span className="relative flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyber-green/50 bg-cyber-panel font-sans text-xs font-semibold text-cyber-text">
          {avatarUrl ? <img src={avatarUrl} alt="" width={40} height={40} loading="lazy" className="h-full w-full object-cover" /> : group.profile.nickname.slice(0, 2).toUpperCase()}
        </span>
        <span className="min-w-0 truncate font-sans text-sm font-medium text-cyber-text">{group.profile.nickname}</span>
      </span>
      <span className="relative flex flex-col gap-1 font-mono text-[11px] leading-4 text-cyber-text">
        <span>{times.age}</span>
        <span className="text-cyber-amber">{times.timeLeft}</span>
      </span>
    </button>;
  };

  return <motion.section role="dialog" aria-modal="true" aria-labelledby="stories-heading" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.16 }} className="fixed inset-0 z-[45] flex h-dvh flex-col bg-cyber-bg text-cyber-text">
    <header className="z-10 shrink-0 border-b border-cyber-border bg-cyber-panel px-3 pb-3 pt-[calc(8px+env(safe-area-inset-top))]">
      <div className="flex min-h-11 items-center gap-2">
        <button type="button" aria-label="Voltar" onClick={onBack} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-cyber-text-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyber-green"><ArrowLeft size={21} aria-hidden="true" /></button>
        <div className="min-w-0"><h1 id="stories-heading" className="font-sans text-lg font-semibold">Stories</h1><p className="font-mono text-[11px] text-cyber-text-dim">{formatActiveStoriesCount(activeCount)}</p></div>
      </div>
    </header>
    <div className="flex-1 overflow-y-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
      {isLoading ? <p role="status" className="py-8 text-center font-sans text-sm text-cyber-text-dim">A carregar stories…</p> : hasError ? <p role="alert" className="py-8 text-center font-sans text-sm text-cyber-text-dim">Não foi possível carregar as stories. Volta atrás e tenta novamente.</p> : <>
        <section aria-labelledby="my-stories-heading" className="mb-6">
          <h2 id="my-stories-heading" className="mb-3 font-mono text-sm font-medium text-cyber-text">As tuas ({myStories.length})</h2>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" aria-label="Adicionar story" onClick={onAddStory} className="ds-glass flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-lg border-dashed border-cyber-green/60 bg-cyber-green/5 px-3 text-center text-cyber-green hover:bg-cyber-green/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green">
              <Plus size={25} aria-hidden="true" /><span className="font-sans text-sm font-medium">Adicionar story</span>
            </button>
            {myStories.length > 0 && <button type="button" aria-label={`Ver as tuas ${myStories.length} stories`} onClick={onOpenMine} className="ds-glass flex min-h-[112px] items-center gap-3 rounded-lg p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyber-green">
              <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyber-green/50 bg-cyber-panel font-sans text-sm font-semibold text-cyber-text">{profileAvatar(myStories, imageUrls)}</span>
              <span className="min-w-0"><span className="block font-sans text-sm font-medium text-cyber-text">As tuas stories</span><span className="font-mono text-[11px] text-cyber-text-dim">{formatMyStoriesCount(myStories.length)}</span></span>
            </button>}
          </div>
        </section>
        {unseen.length > 0 && <section aria-labelledby="new-stories-heading" className="mb-6"><h2 id="new-stories-heading" className="mb-3 font-mono text-sm font-medium text-cyber-text">Novas</h2><div className="grid grid-cols-2 gap-3">{unseen.map((group) => renderGroupCard(group))}</div></section>}
        {seen.length > 0 && <section aria-labelledby="seen-stories-heading" className="mb-6"><h2 id="seen-stories-heading" className="mb-3 font-mono text-sm font-medium text-cyber-text">Vistas</h2><div className="grid grid-cols-2 gap-3">{seen.map((group) => renderGroupCard(group, true))}</div></section>}
        {activeCount === 0 && <p className="ds-glass rounded-lg px-4 py-6 text-center font-sans text-sm text-cyber-text-dim">Ainda não há stories. Adiciona a primeira.</p>}
      </>}
      {!isOnline && <p role="status" className="mt-4 text-center font-sans text-xs text-cyber-text-dim">Sem ligação à Internet.</p>}
    </div>
  </motion.section>;
}

function profileAvatar(stories: Story[], imageUrls: Record<string, string>) {
  const avatarPath = stories[0]?.profile?.avatar_path;
  const url = avatarPath ? imageUrls[avatarPath] : undefined;
  return url ? <img src={url} alt="" width={48} height={48} loading="lazy" className="h-full w-full object-cover" /> : stories[0]?.profile?.nickname.slice(0, 2).toUpperCase() || 'EU';
}
