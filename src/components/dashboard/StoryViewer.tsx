import { useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Sparkles, Trash2, Volume2, X } from 'lucide-react';
import type { StoryGroup, StoryView } from '@/types';

interface StoryViewerProps {
  group: StoryGroup; index: number; imageUrls: Record<string, string>; viewers: StoryView[]; showViewers: boolean;
  onNext: () => void; onPrevious: () => void; onClose: () => void; onDelete: () => void;
  onToggleViewers: () => void; onReact: () => void; formatTime: (value: string) => string;
}

export function StoryViewer(props: StoryViewerProps) {
  const reduceMotion = useReducedMotion();
  const touchStartX = useRef<number | null>(null);
  const story = props.group.stories[props.index];
  if (!story) return null;
  const avatar = props.group.profile?.avatar_path ? props.imageUrls[props.group.profile.avatar_path] : null;
  return <div className="fixed inset-0 z-[100] flex flex-col bg-black text-white" onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={(event) => {
    if (touchStartX.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 60) {
      if (delta < 0) props.onNext();
      else props.onPrevious();
    }
    touchStartX.current = null;
  }}>
    <div className="flex w-full gap-1 px-3 pt-[calc(12px+env(safe-area-inset-top))]" aria-hidden="true">
      {props.group.stories.map((item, index) => <div key={item.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
        <motion.div key={`${item.id}-${props.index}`} className="h-full origin-left bg-white" initial={{ scaleX: index < props.index || (index === props.index && reduceMotion) ? 1 : 0 }} animate={{ scaleX: index <= props.index ? 1 : 0 }} transition={{ duration: index === props.index && !reduceMotion ? 5 : 0, ease: 'linear' }} />
      </div>)}
    </div>
    <header className="flex min-h-16 items-center justify-between gap-2 px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/30 bg-cyber-panel">{avatar && <img src={avatar} alt="" className="h-full w-full object-cover" />}</div>
        <div className="min-w-0"><p className="truncate font-sans text-[15px] font-semibold">{props.group.profile?.nickname}</p><p className="font-sans text-[12px] text-white/70">há {props.formatTime(story.created_at)}</p></div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {props.group.is_own && <>
          <button type="button" aria-label="Apagar story" onClick={props.onDelete} className="flex h-11 w-11 items-center justify-center rounded text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><Trash2 size={19} aria-hidden="true" /></button>
          <button type="button" aria-label={props.showViewers ? 'Ocultar visualizações' : 'Ver visualizações'} onClick={props.onToggleViewers} className="flex h-11 w-11 items-center justify-center rounded text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">{props.showViewers ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>
        </>}
        <button type="button" aria-label="Fechar" onClick={props.onClose} className="flex h-11 w-11 items-center justify-center rounded text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X size={20} aria-hidden="true" /></button>
      </div>
    </header>
    <main className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6" onClick={() => { if (!props.showViewers) props.onNext(); }}>
      <button type="button" aria-label="Story anterior" onClick={(event) => { event.stopPropagation(); props.onPrevious(); }} className="absolute inset-y-0 left-0 z-10 flex w-1/2 items-center justify-start pl-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white"><ChevronLeft size={28} aria-hidden="true" /></button>
      <div className="relative z-20 flex max-h-full w-full max-w-xl flex-col items-center justify-center gap-5" onClick={(event) => event.stopPropagation()}>
        {story.media_type === 'audio' && story.media_path && <div className="flex w-full flex-col items-center gap-4 rounded-md border border-cyber-border bg-cyber-panel p-5"><Volume2 size={32} className="text-cyber-cyan" aria-hidden="true" /><audio src={props.imageUrls[story.media_path] || ''} controls autoPlay className="w-full" /></div>}
        {story.media_type === 'image' && story.media_path && <img src={props.imageUrls[story.media_path] || ''} alt="Imagem da story" className="max-h-[55dvh] w-full rounded object-contain" />}
        {story.content_encrypted && <p className="max-h-[45dvh] overflow-y-auto whitespace-pre-wrap break-words text-center font-sans text-[22px] leading-relaxed">{story.content_encrypted}</p>}
        {!props.group.is_own && <button type="button" onClick={props.onReact} className="ds-btn-secondary min-h-11 gap-2 px-4 font-sans text-[14px] text-cyber-cyan"><Sparkles size={17} aria-hidden="true" />Reagir em anónimo</button>}
      </div>
      <button type="button" aria-label="Story seguinte" onClick={(event) => { event.stopPropagation(); props.onNext(); }} className="absolute inset-y-0 right-0 z-10 flex w-1/2 items-center justify-end pr-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white"><ChevronRight size={28} aria-hidden="true" /></button>
    </main>
    <AnimatePresence>{props.showViewers && props.group.is_own && <motion.section initial={reduceMotion ? false : { y: '100%' }} animate={{ y: 0 }} exit={reduceMotion ? undefined : { y: '100%' }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="absolute inset-x-0 bottom-0 z-20 max-h-[45dvh] overflow-y-auto rounded-t-xl border-t border-cyber-border bg-cyber-panel p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
      <h2 className="mb-2 font-sans text-[15px] font-semibold">Visualizações ({props.viewers.length})</h2>
      {props.viewers.length === 0 ? <p className="py-3 font-sans text-[14px] text-cyber-text-dim">Ainda ninguém viu.</p> : <ul className="divide-y divide-cyber-border">{props.viewers.map((viewer) => <li key={viewer.id} className="flex min-h-11 items-center gap-2 font-sans text-[14px]">{viewer.is_anonymous ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}<span>{viewer.is_anonymous ? 'Anónimo' : viewer.profile?.nickname}</span></li>)}</ul>}
    </motion.section>}</AnimatePresence>
  </div>;
}
