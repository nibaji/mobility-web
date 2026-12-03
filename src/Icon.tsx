import type { ReactNode } from 'react';

const paths: Record<string, ReactNode> = {
  brand: <><path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><path d="M4 12h16"/></>,
  book: <><path d="M12 7C9 4 6 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 2v14"/></>,
  inspect: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M10.5 8v5M8 10.5h5"/></>,
  play: <path d="m9 5 11 7-11 7z" fill="currentColor"/>,
  pause: <path d="M9 5v14m6-14v14" strokeWidth="3"/>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/></>,
  moon: <path d="M20 14a8 8 0 0 1-10-10 8.4 8.4 0 1 0 10 10Z"/>,
  right: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  left: <path d="M20 12H5m6 6-6-6 6-6"/>,
  audio: <><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
  muted: <><path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/></>,
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
