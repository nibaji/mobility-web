import { seekProgress } from '../playback/engine.ts';

export const tempo = { lift: 2000, hold: 1000, lower: 2000, reset: 1000 };
export const duration = tempo.lift + tempo.hold + tempo.lower + tempo.reset;

export type Variant = 'standard' | 'arch' | 'knee-drift' | 'partial';
export type Angle = 'side' | 'feet';

export interface Point {
  x: number;
  y: number;
}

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

export const shoulder = { x: 142, y: 190 };
export const ankle = { x: 362, y: 197 };
export const dimensions = { trunk: 109, thigh: 105, shin: 100, halfStance: 32 };

export function bridgePose(progress: number, variant: Variant) {
  const liftAmount = liftAt(progress);
  const range = variant === 'partial' ? 0.48 : 1;
  const angle = (-24.5 * liftAmount * range) * Math.PI / 180;
  const hip = {
    x: shoulder.x + dimensions.trunk * Math.cos(angle),
    y: shoulder.y + dimensions.trunk * Math.sin(angle),
  };
  const arch = variant === 'arch' ? liftAmount * 18 : 0;
  const drift = variant === 'knee-drift' ? liftAmount * 20 : 0;
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const distance = Math.hypot(dx, dy);
  // The lateral knee displacement shortens the projected links, not the full links.
  const thigh = Math.sqrt(dimensions.thigh ** 2 - drift ** 2);
  const shin = Math.sqrt(dimensions.shin ** 2 - drift ** 2);
  const along = (thigh ** 2 - shin ** 2 + distance ** 2) / (2 * distance);
  const above = Math.sqrt(Math.max(0, thigh ** 2 - along ** 2));
  const knee = {
    x: hip.x + (along * dx + above * dy) / distance,
    y: hip.y + (along * dy - above * dx) / distance,
  };
  return { shoulder, hip, knee, ankle, arch, drift, liftAmount };
}
