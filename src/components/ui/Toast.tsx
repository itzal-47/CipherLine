import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface ToastProps {
  message: string | null;
  onClose: () => void;
}

export function Toast({ message, onClose }: ToastProps) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, 4000);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  return <AnimatePresence>
    {message && <motion.div
      role="status"
      aria-live="polite"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: 8 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
      className="pointer-events-none fixed bottom-[calc(16px+env(safe-area-inset-bottom))] left-0 right-0 z-[1200] flex justify-center px-4"
    ><span className="w-full max-w-sm rounded-md border border-cyber-border bg-cyber-panel px-4 py-3 text-center font-sans text-[13px] leading-relaxed text-cyber-text shadow-lg">{message}</span></motion.div>}
  </AnimatePresence>;
}
