'use client';

import { useEffect, useState } from 'react';
import { useDominoStore } from '@/store/useDominoStore';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  const setStoreReduced = useDominoStore((s) => s.setReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReduced(mq.matches);
      setStoreReduced(mq.matches);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [setStoreReduced]);

  return reduced;
}
