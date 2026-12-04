import { seekProgress } from '../playback/engine.ts';

export const tempo = { lift: 2000, hold: 1000, lower: 2000, reset: 1000 };
export const duration = tempo.lift + tempo.hold + tempo.lower + tempo.reset;

const { lift, hold, lower } = tempo;
const lowerStart = lift + hold;
const resetStart = lowerStart + lower;

function ease(value: number) {
  return value * value * (3 - 2 * value);
}

export function liftAt(progress: number) {
  const elapsed = seekProgress(progress) * duration;
  if (elapsed < lift) return ease(elapsed / lift);
  if (elapsed < lowerStart) return 1;
  if (elapsed < resetStart) return 1 - ease((elapsed - lowerStart) / lower);
  return 0;
}
