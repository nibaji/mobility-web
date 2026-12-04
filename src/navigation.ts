import type { Mode } from './instruction/Studio';

export function routeFromHash(hash: string): { id: number; mode: Mode } | undefined {
  if (hash === '#learn' || hash === '#inspect') return { id: 22, mode: hash === '#learn' ? 'Learn' : 'Inspect' };
  const match = /^#exercise\/([0-9]{1,2})(?:\/(learn|inspect))?$/.exec(hash);
  if (!match) return;
  const id = Number(match[1]);
  if (id < 1 || id > 22) return;
  return { id, mode: match[2] === 'inspect' ? 'Inspect' : 'Learn' };
}

export const exerciseHref = (id: number, mode: Mode = 'Learn') =>
  id === 22 ? '#exercise/22' : `#exercise/${String(id).padStart(2, '0')}/${mode.toLowerCase()}`;
