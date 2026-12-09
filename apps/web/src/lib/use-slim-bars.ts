'use client';

import { useEffect, useRef, useState } from 'react';
import { nextSlim, restingScroll } from './slim-bars';

// Whether the phone's bars are slim; every page opens with them full.
export const useSlimBars = (pathname: string) => {
  const [slim, setSlim] = useState(false);
  const [seen, setSeen] = useState(pathname);
  const scroll = useRef(restingScroll(0));

  if (seen !== pathname) {
    setSeen(pathname);
    setSlim(false);
  }

  useEffect(() => {
    scroll.current = restingScroll(window.scrollY);
    const onScroll = () => {
      const { state, move } = nextSlim(scroll.current, {
        scrollY: window.scrollY,
        screenHeight: window.innerHeight,
        pageHeight: document.documentElement.scrollHeight,
      });
      scroll.current = state;

      if (move) {
        setSlim(move === 'slim');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, [pathname]);

  return slim;
};
