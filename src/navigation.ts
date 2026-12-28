export function routeFromHash(hash: string): { id: number } | undefined {
  if (hash === '#learn' || hash === '#inspect') return { id: 22 };
  const match = /^#exercise\/([0-9]{1,2})(?:\/(?:learn|inspect))?$/.exec(hash);
  if (!match) return;
  const id = Number(match[1]);
  if (id < 1 || id > 22) return;
  return { id };
}

export const exerciseHref = (id: number) => `#exercise/${String(id).padStart(2, '0')}`;

// Pages for one person's training. Nothing links to them, so they open only from their address.
export const liftTabs = ['squat', 'bench', 'deadlift'] as const;
export type LiftTab = (typeof liftTabs)[number];

export type Page = { name: 'routine' } | { name: 'powerlifting'; tab: LiftTab };

export function pageFromPath(path: string): Page | undefined {
  const [, name, tab, ...rest] = path.replace(/\/$/, '').split('/');
  if (rest.length) return;
  if (name === 'routine' && tab === undefined) return { name };
  if (name !== 'powerlifting') return;
  const chosen = tab === undefined ? liftTabs[0] : liftTabs.find((entry) => entry === tab);
  return chosen && { name, tab: chosen };
}

// The routine page's earlier address.
export const oldRoutineHash = '#daily-routine';
