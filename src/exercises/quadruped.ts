import { add, along, body, down, forward, lengths, mix, reach, scale, sides, smooth, unit } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';
import { bilateral } from './rig.ts';

export function catSpine(bend: number): Vec[] {
  const total = lengths.trunk;
  const pelvis: Vec = [0,48,-25];
  // Equal-length chords along a circular arc. The neutral limit is a straight spine.
  return Array.from({ length: 9 }, (_, index): Vec => {
    const angle = bend * (index / 8 - .5);
    const radius = Math.abs(bend) > 1e-7 ? (total/8)/(2*Math.sin(bend/16)) : 0;
    if (!radius) return add(pelvis,[0,0,total*index/8]);
    return add(pelvis,[0,radius*(Math.cos(angle)-Math.cos(bend/2)),radius*(Math.sin(angle)+Math.sin(bend/2))]);
  });
}

export function quadruped(id: 10 | 11 | 12 | 20, progress: number, variant: string): Pose {
  const { sign, amount } = bilateral(progress);
  const magnitude = variant === 'partial' ? .45 : 1;
  const bend = id === 12 ? -sign * amount * (variant === 'mistake' ? 1.32 : .9) * magnitude : 0;
  const bladePhase = id === 10 && variant !== 'mistake' ? (progress < .25 || progress >= .75 ? 0 : 1) : 0;
  const curve = catSpine(bend);
  const zStart = curve[0][2];
  const pitch = Math.asin(3.65/(curve.at(-1)![2]-zStart));
  const spine = curve.map(([x,y,z]): Vec => {
    const height = y-48;
    const depth = z-zStart;
    return [x,48+height*Math.cos(pitch)+depth*Math.sin(pitch),
      zStart+depth*Math.cos(pitch)-height*Math.sin(pitch)];
  });
  const hipCenter = spine[0];
  const chest = spine[8];
  const turn = id === 11 ? amount * (variant === 'mistake' ? 1.26 : .86) * magnitude : 0;
  const contacts: Vec[] = [];
  const headUp = unit(add([0,.35,1],scale([0,-1,0],bend*.68)));
  const pose = body((side: Side): Half => {
    const hip: Vec = [10*side,hipCenter[1],hipCenter[2]];
    const working = id === 11 && side === sign;
    const shoulder: Vec = working
      ? [sign*(-13+26*Math.cos(turn)),chest[1]+26*Math.sin(turn),chest[2]]
      : [13*side,chest[1],chest[2]];
    const wrist: Vec = [13*side,3,28];
    const knee: Vec = [10*side,5,-25];
    const ankle = along(knee,[0,-.03,-1],lengths.shin);
    const plantedArm = reach(shoulder,wrist,[0,0,-1],lengths.upper,lengths.fore);
    const plantedLeg: Half['leg'] = [hip,knee,ankle];
    const handNearHead = add(chest,[side*5,8,15]);
    const rotating = reach(shoulder,mix(wrist,handNearHead,smooth(Math.min(1,amount*2.7))),
      [side,1,-.2],25,24);
    const isBirdArm = id === 20 && side === sign;
    const isBirdLeg = id === 20 && side !== sign;
    const extension = amount * magnitude;
    const reachingArm = reach(shoulder,add(wrist,[0,45*extension,47*extension]),[0,0,-1],25,24);
    const reachingLeg = reach(hip,add(plantedLeg[2],[0,(variant === 'mistake' ? 60 : 43)*extension,-42*extension]),[0,-1,0],43,41);
    if ((!isBirdArm && !working) || amount === 0) contacts.push(wrist);
    if (!isBirdLeg || amount === 0) contacts.push([knee[0],0,knee[2]]);
    const leg = isBirdLeg ? reachingLeg : plantedLeg;
    return {
      arm: working ? rotating : isBirdArm ? reachingArm : plantedArm,
      leg, foot: along(leg[2],[0,0,-1],13),
    };
  },spine,headUp,unit(add(down,scale(forward,.25))),contacts,chest);
  if (id === 10) pose.blades = sides.map(side => add(chest,[side*(6 + bladePhase*4*magnitude),3,-9])) as [Vec,Vec];
  pose.floor = true;
  return pose;
}
