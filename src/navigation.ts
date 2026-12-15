export function routeFromHash(hash: string): { id: number } | undefined {
  if (hash === '#learn' || hash === '#inspect') return { id: 22 };
  const match = /^#exercise\/([0-9]{1,2})(?:\/(?:learn|inspect))?$/.exec(hash);
  if (!match) return;
  const id = Number(match[1]);
  if (id < 1 || id > 22) return;
  return { id };
}

export const exerciseHref = (id: number) => `#exercise/${String(id).padStart(2, '0')}`;

// A page for a personal routine. Nothing links to it, so it opens only from its address.
export const routineHash = '#daily-routine';
