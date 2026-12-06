import type { ReactNode } from 'react';

function rotationMark() {
  return <>
    <path strokeWidth="1.5" d="M12 13.7 17.46 16.85M12 13.7 6.54 16.85M12 13.7 12 7.4M12 7.4 17.46 10.55M12 7.4 6.54 10.55M6.54 16.85 12 20M6.54 16.85 6.54 10.55M6.54 10.55 12 13.7M17.46 16.85 12 20M17.46 16.85 17.46 10.55M17.46 10.55 12 13.7M12 20 12 13.7M12 13.7 14.62 15.21M12 13.7 9.38 15.21M12 13.7 12 10.68M12 10.68 14.62 12.19M12 10.68 9.38 12.19M9.38 15.21 12 16.72M9.38 15.21 9.38 12.19M9.38 12.19 12 13.7M14.62 15.21 12 16.72M14.62 15.21 14.62 12.19M14.62 12.19 12 13.7M12 16.72 12 13.7"/>
    <path strokeWidth="1.5" d="M12 7.4 12 3M9.88 5.05 12 3 14.12 5.05M6.54 16.85 2.73 19.05M5.57 19.86 2.73 19.05 3.45 16.19M17.46 16.85 21.27 19.05M20.55 16.19 21.27 19.05 18.43 19.86"/>
  </>;
}

const paths: Record<string, ReactNode> = {
  brand: rotationMark(),
  book: <><path d="M12 7C9 4 6 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 2v14"/></>,
  inspect: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M10.5 8v5M8 10.5h5"/></>,
  play: <path d="m9 5 11 7-11 7z" fill="currentColor"/>,
  pause: <path d="M9 5v14m6-14v14" strokeWidth="3"/>,
  light: <><circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M5.6 5.6l1.4 1.4m10 10 1.4 1.4M3 12h2m14 0h2M5.6 18.4l1.4-1.4m10-10 1.4-1.4"/></>,
  dark: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5z"/>,
  system: <><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor"/></>,
  orbit: rotationMark(),
  right: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  left: <path d="M20 12H5m6 6-6-6 6-6"/>,
  audio: <><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
  muted: <><path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/></>,
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
