import { useCallback, useEffect, useRef } from 'react';
import type { View } from 'react-native';

type ViewRef = React.ComponentRef<typeof View>;

export type Box = { x: number; y: number; width: number; height: number };

const boxes = new Map<string, Box>();
const listeners = new Set<() => void>();
const measurers = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

export function clearBox(id: string): void {
  boxes.delete(id);
}

export function getBox(id: string): Box | undefined {
  return boxes.get(id);
}

/** Every mounted target measures itself again. */
export function requestMeasure(): void {
  measurers.forEach((m) => m());
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/**
 * Registers a view as a tour target. Put `ref` and `onLayout` on a plain View
 * (with collapsable={false}). Pass undefined to opt out.
 */
export function useTourTarget(id: string | undefined): { ref: React.RefObject<ViewRef | null>; onLayout: () => void } {
  const ref = useRef<ViewRef | null>(null);
  const mounted = useRef(true);
  const measure = useCallback(() => {
    if (!id) return;
    ref.current?.measureInWindow((x, y, width, height) => {
      if (!mounted.current || !width || !height) return;
      const old = boxes.get(id);
      if (old && old.x === x && old.y === y && old.width === width && old.height === height) return;
      boxes.set(id, { x, y, width, height });
      notify();
    });
  }, [id]);
  useEffect(() => {
    mounted.current = true;
    if (!id) return;
    measurers.add(measure);
    return () => {
      mounted.current = false;
      measurers.delete(measure);
      boxes.delete(id);
    };
  }, [id, measure]);
  return { ref, onLayout: measure };
}

const scrollers = new Map<string, (dy: number) => void>();
export function registerScroller(tab: string, fn: (dy: number) => void): () => void {
  scrollers.set(tab, fn);
  return () => { if (scrollers.get(tab) === fn) scrollers.delete(tab); };
}
export function scrollBy(tab: string, dy: number): void {
  scrollers.get(tab)?.(dy);
}
