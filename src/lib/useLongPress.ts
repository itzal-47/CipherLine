import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';

type Point = { x: number; y: number };

export function exceedsMoveTolerance(start: Point, current: Point, tolerance: number): boolean {
  return Math.hypot(current.x - start.x, current.y - start.y) > tolerance;
}

interface UseLongPressOptions {
  onLongPress: () => void;
  delay?: number;
  moveTolerance?: number;
}

export function useLongPress({ onLongPress, delay = 450, moveTolerance = 8 }: UseLongPressOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<Point | null>(null);
  const firedRef = useRef(false);
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;

  const cancel = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    startRef.current = null;
    document.removeEventListener('scroll', cancel, true);
  }, []);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    cancel();
    firedRef.current = false;
    startRef.current = { x: event.clientX, y: event.clientY };
    document.addEventListener('scroll', cancel, true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      startRef.current = null;
      document.removeEventListener('scroll', cancel, true);
      firedRef.current = true;
      onLongPressRef.current();
    }, delay);
  }, [cancel, delay]);

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (startRef.current && exceedsMoveTolerance(startRef.current, { x: event.clientX, y: event.clientY }, moveTolerance)) cancel();
  }, [cancel, moveTolerance]);
  const onPointerUp = useCallback(() => cancel(), [cancel]);
  const onPointerCancel = useCallback(() => cancel(), [cancel]);
  const onPointerLeave = useCallback(() => cancel(), [cancel]);
  const onContextMenu = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault();
    cancel();
    firedRef.current = true;
    onLongPressRef.current();
  }, [cancel]);
  const consumeClick = useCallback(() => {
    if (!firedRef.current) return false;
    firedRef.current = false;
    return true;
  }, []);

  useEffect(() => cancel, [cancel]);

  return {
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onPointerLeave, onContextMenu },
    consumeClick,
  };
}
