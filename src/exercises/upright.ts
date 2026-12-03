import { add, along, body, down, forward, lengths, linked, mix, pulse, reach, smooth, up } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';

export function upright(id: number, p: number, variant: string): Pose {
  const range = variant === 'partial' ? .43 : 1;
  const mistake = variant === 'mistake';
  const cycle = 2*Math.PI*p;
  const pulseAmount = pulse(p)*range;
  const local = p < .5 ? p*2 : (p-.5)*2;
  const sideMoving: Side = p < .5 ? -1 : 1;
  const swing = (15 === id || 16 === id)
    ? Math.sin(local*2*Math.PI)*Math.sin(local*Math.PI)*range : 0;
  const swingLift = Math.sin(local*Math.PI)*range*3.4;
  const standingSupport = id >= 15 && id <= 17 || id === 19;
  const seated = id === 2 || id === 3 || id === 18;
  const rock = id === 19 ? -Math.sin(cycle) * .30 * range : 0;
  const heel: Vec = [0,3,0];
  const rotatingAnkle: Vec = [0,3+3*Math.cos(rock)+5*Math.sin(rock)+Math.max(0,-15*Math.sin(rock)),3*Math.sin(rock)];
  const rotatingToes: Vec = [0,3+15*Math.sin(rock)+Math.max(0,-15*Math.sin(rock)),15*Math.cos(rock)];
  const hipCenter: Vec = seated ? [0,51,-13] : [0,90+rotatingAnkle[1]-6,rotatingAnkle[2]];
  const trunkLean = mistake && ([2,6,7,8,15,16,17,19].includes(id)) ? 11*pulseAmount : 0;
  const chest = along(hipCenter,[id === 2 || id === 15 || id === 19 ? 0 : trunkLean,51,[2,15,19].includes(id) ? trunkLean : 0],51);
  const crownDirection: Vec = id === 2 ? [0,1, .32*Math.sin(cycle)*range] : up;
  const face: Vec = id === 3 ? [Math.sin(.86*Math.sin(cycle)*range),0,Math.cos(.86*Math.sin(cycle)*range)]
    : id === 2 ? [0,-.7*Math.sin(cycle)*range,1] : forward;
  const turnedChest = mistake && id === 3 ? .38*Math.sin(cycle) : 0;
  const contact: Vec[] = [];
  const pose = body((side): Half => {
    const hip = add(hipCenter,[side*10,0,0]);
    const roll = (id === 4 || id === 5) ? smooth(Math.min(1,p*8,(1-p)*8))*range : 0;
    const shoulder = add(chest,[13*side*Math.cos(turnedChest),
      roll*(mistake ? 11 : 6)*Math.sin(cycle),side*13*Math.sin(turnedChest)+roll*4*(1-Math.cos(cycle))*(id === 4 ? 1 : -1)]);
    let arm = linked(shoulder,[side*.06,-1,0],down,lengths.upper,lengths.fore);
    if (id === 6) {
      const angle = (Math.PI*.82)*pulseAmount;
      const direction: Vec = [0,-Math.cos(angle),Math.sin(angle)];
      arm = linked(shoulder,direction,direction,25,24);
    }
    if (id === 7) {
      const opening = smooth(Math.max(0,Math.min(1,(p-.43)/.14))) * (1-smooth(Math.max(0,(p-.93)/.07)));
      const onWall = side === -1 ? 1-opening : opening;
      const target = mix([14*side,94,5],[13*side,119 + pulse(local)*43*range,22],onWall);
      arm = reach(shoulder,target,[side*.6,-1,0],25,24);
      if (onWall === 1) contact.push(arm[2]);
    }
    if (id === 8) {
      const angle = 1.5 - pulseAmount*1.3;
      const radial = Math.sqrt(25**2-22**2);
      const elbow: Vec = [shoulder[0]+side*Math.cos(angle)*radial,shoulder[1]-Math.sin(angle)*radial,22];
      arm = [shoulder,elbow,add(elbow,[0,24,0])];
      contact.push(elbow,arm[2]);
    }
    if (standingSupport && side === -1) {
      arm = reach(shoulder,[-33,106,21],[0,-1,0],25,24);
      contact.push(arm[2]);
    }
    if (seated) {
      arm = reach(shoulder,[10*side,61,9],[side,-1,0],25,24);
      contact.push(arm[2]);
    }
    let ankle = add(rotatingAnkle,[10*side,0,0]);
    let leg = reach(hip,ankle,[0,0,1],43,41);
    if (seated) {
      leg = linked(hip,[0,-.1,1],id === 18 ? [0,-1,.52] : [0,-1,0],43,41);
      ankle = leg[2];
    }
    if (id >= 15 && id <= 17 && side === sideMoving) {
      const angle = swing * (mistake ? .9 : .52);
      if (id === 15) {
        leg = linked(hip,[0,-Math.cos(angle),Math.sin(angle)],
          [0,-Math.cos(angle-.09*pulse(local)),Math.sin(angle-.09*pulse(local))],43,41);
      } else if (id === 16) {
        leg = linked(hip,[Math.sin(angle)*side,-Math.cos(angle),.05 + swingLift*.02],
          [Math.sin(angle)*side,-Math.cos(angle),0],43,41);
      } else {
        const a = pulse(local)*range;
        const yaw = side*(.9*(1-Math.cos(local*2*Math.PI))*.5);
        const flex = a*(mistake ? 1.55 : 1.1);
        leg = linked(hip,[Math.sin(yaw)*Math.sin(flex),-Math.cos(flex),Math.cos(yaw)*Math.sin(flex)],
          [0,-1,-.32*a],43,41);
      }
      ankle = leg[2];
    } else {
      const contactPoint: Vec = id === 19 && rock >= 0 ? heel : id === 19 ? rotatingToes : [0,0,ankle[2]];
      contact.push(add(contactPoint,[side*10,0,0]));
    }
    let foot = id === 19 ? add(rotatingToes,[10*side,0,0]) : along(ankle,[0,-.17,1],15);
    if (id === 18 && side === sideMoving) {
      const angle = local*4*Math.PI;
      const circle = local < .5 ? angle : -angle;
      const shift = Math.sin(local*Math.PI)*10*range;
      const movingAnkle = mistake ? along(leg[1],[.23*Math.sin(angle)*Math.sin(local*Math.PI),-1,.52],41) : ankle;
      leg[2] = movingAnkle;
      foot = along(movingAnkle,[Math.sin(circle)*shift,Math.cos(circle)*shift,15],15);
    }
    return { arm, leg, foot };
  }, [hipCenter,chest],crownDirection,face,contact,chest);
  if (id === 6) pose.wand = [pose.halves[0].arm[2],pose.halves[1].arm[2]];
  if (id === 7 || id === 8) pose.prop = 'wall';
  if (seated) pose.prop = 'chair';
  if (standingSupport) pose.prop = 'rail';
  return pose;
}

