// «Близко ли к экрану»: один общий IntersectionObserver на всю ленту шкафов.
// Шкафы дальше полутора экранов не рисуются — так большая библиотека не тормозит.
import { useCallback, useEffect, useRef, useState } from 'react';

const listeners = new Map<Element, (near: boolean) => void>();
let observer: IntersectionObserver | null = null;
let root: Element | null = null;

function shared() {
  const stacks = document.getElementById('stacks');
  if (!observer || root !== stacks) {
    observer?.disconnect();
    root = stacks;
    observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => listeners.get(e.target)?.(e.isIntersecting)),
      { root: stacks, rootMargin: '1500px 0px' },
    );
    listeners.forEach((_, el) => observer!.observe(el));
  }
  return observer;
}

export function useNearViewport(initial: boolean): [(el: Element | null) => void, boolean] {
  const [near, setNear] = useState(initial);
  const current = useRef<Element | null>(null);
  const ref = useCallback((el: Element | null) => {
    if (current.current) {
      listeners.delete(current.current);
      observer?.unobserve(current.current);
    }
    current.current = el;
    if (el) {
      listeners.set(el, setNear);
      shared().observe(el);
    }
  }, []);
  useEffect(
    () => () => {
      if (current.current) {
        listeners.delete(current.current);
        observer?.unobserve(current.current);
      }
    },
    [],
  );
  return [ref, near];
}
