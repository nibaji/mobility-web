import { add, along, bilateral, body, down, linked, mix, pulse, reach, smooth, up } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';

export function floorPose(id: 1 | 9 | 13 | 14 | 21,p: number,variant: string): Pose {
  const onBack = id === 1 || id === 13;
  const amount = pulse(p) * (variant === 'partial' ? .45 : 1);
  const { sign, amount: unilateral } = bilateral(p);
  const smaller = variant === 'partial' ? .45 : 1;
  const mistake = variant === 'mistake';
  const hipCenter: Vec = [0,14,-28];
  const chest: Vec = [0,14,23];
  const contacts: Vec[] = [[0,0,23],[0,0,-28],[0,0,42]];
  const pose = body((side: Side): Half => {
    const shoulder: Vec = [13*side,14,23];
    const lift = id === 14 && side === sign ? unilateral*smaller : 0;
    const hip: Vec = [10*side,14+lift*12,-28];
    let arm = linked(shoulder,[side*.13,-.1,-1],[0,-.06,-1],25,24);
    if (id === 9 || id === 21) {
      const segment = id === 9 ? Math.min(3,Math.floor(p*4)) : 3;
      const local = id === 9 ? p*4-segment : p;
      const liftAmount = pulse(local)*smaller;
      const headings = [0,.63,Math.PI/2,1.9];
      const from = headings[segment];
      const to = headings[(segment+1)%4];
      const transition = id === 21 ? 0 : smooth(Math.max(0,(local-.77)/.23));
      const angle = from+(to-from)*transition;
      const bend = segment === 3 ? 1-transition : segment === 2 ? transition : 0;
      const raisedShoulder = add(shoulder,[0,mistake ? 8*liftAmount : 0,0]);
      arm = linked(raisedShoulder,[side*Math.sin(angle),liftAmount*.20-.11,Math.cos(angle)],
        [side*Math.sin(angle)*(1-bend)-side*.19*bend,liftAmount*.20-.11,Math.cos(angle)*(1-bend)+bend],25,24);
    }
    if (id === 14) {
      arm = linked(shoulder,[side,-.1,0],[side,-.05,0],25,24);
      contacts.push(arm[2]);
    }
    let leg = linked(hip,[0,-.14,-1],[0,-.09,-1],43,41);
    if (onBack) {
      const foot: Vec = [side*14,6,-83];
      const opening = id === 13 && side === sign ? unilateral*smaller*(mistake ? 1.7 : .95) : 0;
      leg = reach(hip,foot,[side*Math.sin(opening),Math.cos(opening),0],43,41);
      contacts.push([foot[0],0,foot[2]]);
    }
    if (id === 14 && side === sign) {
      const bend = lift*(mistake ? 1.4 : 1.05);
      leg = linked(hip,[side*.03,Math.sin(bend)*.23,-1],
        mix([0,-.09,-1],[-side*.92,.51,-.15],lift),43,41);
    }
    const foot = along(leg[2],[0,-.1,-1],14);
    return { arm, leg, foot };
  }, [hipCenter,chest], [0,0,1], onBack ? up : down, contacts, chest);
  if (id === 1) {
    pose.face = [0,1,(mistake ? -.65 : -.24)*amount];
    if (mistake) pose.crown = add(pose.crown,[0,10*amount,-3*amount]);
  }
  if (id === 21 && mistake) pose.crown = add(pose.crown,[0,12*amount,0]);
  pose.floor = true;
  return pose;
}
