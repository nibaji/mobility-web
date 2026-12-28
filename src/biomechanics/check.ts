// Runs every biomechanics and physics check on one movement. Poses are in centimetres, y up.
import { Mesh, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Pose, Vec } from '../exercises/rig.ts';
import { wallDepth } from '../exercises/upright.ts';
import { disposeScene } from '../three/viewport.ts';
import { measure, rightness, spineShare, v } from './anatomy.ts';
import type { Reading } from './anatomy.ts';
import { angleTolerance, combinedSpineLimit, limits, overlapTolerance } from './limits.ts';
import type { LimitId } from './limits.ts';
import { ellipsoids, handSolid, loft, overlap, primitive, readRings } from './solids.ts';
import type { Solid } from './solids.ts';
import type { Subject } from './subjects.ts';

export interface Finding {
  /** Stable name used by the allowlist, e.g. 'right hipTurn' or 'overlap: left hand / torso'. */
  id: string;
  label: string;
  /** Worst value, the limit it breaks there and the progress (0..1) where that happens. */
  value: number;
  limit: number;
  unit: string;
  at: number;
  /** Share of sampled frames that fail and the first and last failing progress. */
  share: number;
  from: number;
  to: number;
}

/** Keeps the worst case of each finding over the loop. */
class Findings {
  private readonly found = new Map<string, Finding & { excess: number; count: number }>();
  private readonly total: number;
  constructor(total: number) { this.total = total; }
  add(id: string, label: string, value: number, limit: number, unit: string, at: number, scale = 1) {
    const excess = Math.abs(value - limit) / scale;
    const known = this.found.get(id);
    if (!known) { this.found.set(id, { id, label, value, limit, unit, at, share: 0, from: at, to: at, excess, count: 1 }); return; }
    known.count++;
    known.from = Math.min(known.from, at);
    known.to = Math.max(known.to, at);
    if (excess > known.excess) Object.assign(known, { value, limit, at, excess });
  }
  /** Reports a plain "no more than" check. */
  most(limit: LimitId, value: number, at: number, part = '') {
    const { high, label, unit } = limits[limit];
    if (value > high) this.add(part ? `${limit}: ${part}` : limit, part ? `${label}: ${part}` : label, value, high, unit, at);
  }
  list(): Finding[] {
    return [...this.found.values()].map(({ count, id, label, value, limit, unit, at, from, to }) =>
      ({ id, label, value, limit, unit, at, from, to, share: Math.min(1, count / this.total) }));
  }
}

// ---- Rendered parts ----

type Names = 'left' | 'right';
interface Limb { side: Names; hand: Object3D; shoe: Object3D; arm: Mesh; leg: Mesh }
interface Cloud { name: string; points: Float64Array }

function readScene(root: Object3D, secondIsRight: boolean) {
  const named = (name: string) => root.children.filter((part): part is Mesh => part instanceof Mesh && part.name === name);
  const groups = (name: string) => root.children.filter((part) => part.children.some((mesh) => mesh.name === name));
  const [hands, shoes, arms, legs] = [groups('palm'), groups('sole'), named('arm'), named('leg')];
  const limbs = [0, 1].map((i): Limb => ({ side: (i === 1) === secondIsRight ? 'right' : 'left', hand: hands[i], shoe: shoes[i], arm: arms[i], leg: legs[i] }));
  return { limbs, torso: named('torso')[0], head: groups('occiput')[0] };
}

const child = (group: Object3D, name: string) => group.getObjectByName(name) as Mesh;

/** World vertices in centimetres. */
function cloud(name: string, meshes: readonly Mesh[]): Cloud {
  const points = new Float64Array(meshes.reduce((n, mesh) => n + mesh.geometry.getAttribute('position').count, 0) * 3);
  let k = 0;
  for (const mesh of meshes) {
    const array = mesh.geometry.getAttribute('position').array, m = mesh.matrixWorld.elements;
    for (let i = 0; i < array.length; i += 3) {
      const [x, y, z] = [array[i], array[i + 1], array[i + 2]];
      points[k++] = (m[0] * x + m[4] * y + m[8] * z + m[12]) * 100;
      points[k++] = (m[1] * x + m[5] * y + m[9] * z + m[13]) * 100;
      points[k++] = (m[2] * x + m[6] * y + m[10] * z + m[14]) * 100;
    }
  }
  return { name, points };
}

function lowest({ points }: Cloud) {
  let low = Infinity;
  for (let i = 1; i < points.length; i += 3) low = Math.min(low, points[i]);
  return low;
}

// ---- Balance ----

type P2 = readonly [number, number];

/** Distance from `p` to the convex hull of `points` (0 inside). */
export function outsideHull(p: P2, points: readonly P2[]) {
  if (!points.length) return Infinity;
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (list: P2[]) => {
    const hull: P2[] = [];
    for (const q of list) { while (hull.length > 1 && turn(hull.at(-2)!, hull.at(-1)!, q) <= 0) hull.pop(); hull.push(q); }
    return hull.slice(0, -1);
  };
  const hull = sorted.length < 3 ? sorted : [...chain(sorted), ...chain([...sorted].reverse())];
  if (hull.length > 2 && hull.every((a, i) => turn(a, hull[(i + 1) % hull.length], p) >= 0)) return 0;
  return Math.min(...hull.map((a, i) => {
    const b = hull[(i + 1) % hull.length], d = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
    return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t);
  }));
}

/** Share of body mass (70 kg) of the drawn props: a 16 kg bell, and a plate of 2.5 kg at 12 cm radius. */
const heldMass = (held: NonNullable<Pose['held']>) => (held.kind === 'kettlebell' ? 16 : 2.5 * ((held.radius ?? 22.5) / 12) ** 2) / 70;

/** Point masses of the body (segment shares after Winter, recalled), with any held prop. */
export function pointMasses(pose: Pose): { mass: number; at: Vector3 }[] {
  const spine = pose.spine.map(v);
  const along = (fraction: number) => {
    const index = fraction * (spine.length - 1), i = Math.min(spine.length - 2, Math.floor(index));
    return spine[i].clone().lerp(spine[i + 1], index - i);
  };
  const list = [{ mass: .142, at: along(.04) }, { mass: .139, at: along(.38) }, { mass: .216, at: along(.8) },
    { mass: .081, at: spine.at(-1)!.clone().lerp(v(pose.crown), .62) }];
  for (const { arm, leg, foot } of pose.halves) {
    const [shoulder, elbow, wrist, hip, knee, ankle] = [...arm, ...leg].map(v);
    list.push({ mass: .028, at: shoulder.clone().lerp(elbow, .436) }, { mass: .016, at: elbow.clone().lerp(wrist, .43) }, { mass: .006, at: elbow.clone().lerp(wrist, 1.2) },
      { mass: .1, at: hip.clone().lerp(knee, .433) }, { mass: .0465, at: knee.clone().lerp(ankle, .433) }, { mass: .0145, at: ankle.clone().lerp(v(foot), .4) });
  }
  if (pose.held) list.push({ mass: heldMass(pose.held), at: v(pose.held.center) });
  for (const { kg, center } of pose.loads ?? []) list.push({ mass: kg / 70, at: v(center) });
  return list;
}

export const gravity = 981;

/** Where the ground must push for the drawn motion: equals the centre of mass's shadow when nothing accelerates. */
export function groundPush(subject: Subject, p: number) {
  // Differences over a tenth of a second smooth the joins between eased keyframes.
  const step = Math.min(.03, .1 / subject.duration), h = step * subject.duration;
  const wrap = (q: number) => q < 0 ? q + 1 : q > 1 ? q - 1 : q;
  const [before, now, after] = [wrap(p - step), p, wrap(p + step)].map((q) => pointMasses(subject.pose(q)));
  const com = new Vector3(), force = new Vector3(), moment = new Vector3();
  let total = 0;
  now.forEach(({ mass, at }, i) => {
    const push = before[i].at.clone().add(after[i].at).addScaledVector(at, -2).divideScalar(h * h).setY(0)
      .setY((before[i].at.y + after[i].at.y - 2 * at.y) / (h * h) + gravity).multiplyScalar(mass);
    com.addScaledVector(at, mass);
    force.add(push);
    moment.add(at.clone().cross(push));
    total += mass;
  });
  com.divideScalar(total);
  // The ground has to push that much less wherever something else already pulls.
  for (const { newtons, at, toward } of subject.pose(p).pulls ?? []) {
    const pull = v(toward).sub(v(at)).normalize().multiplyScalar(newtons * 100 / 70);
    force.sub(pull);
    moment.sub(v(at).cross(pull));
  }
  // The point on y = 0 about which the needed push has no tipping moment.
  const zmp: P2 = [moment.z / force.y, -moment.x / force.y];
  return { com, zmp, force: force.divideScalar(total) };
}

// ---- Overlap pairs ----

interface Region { name: string; solid: Solid; from: number; to: number }
interface Pair { a: Region; b: Region; tolerance: number }

function overlapPairs(parts: ReturnType<typeof bodySolids>): Pair[] {
  const { torso, head, limbs } = parts;
  const { bony, limb, hands, feet, muscle, armpit, fold } = overlapTolerance;
  const region = (name: string, solid: Solid, from = -1, to = 2): Region => ({ name, solid, from, to });
  const pairs: Pair[] = [];
  const add = (a: Region, b: Region, tolerance: number) => pairs.push({ a, b, tolerance });
  limbs.forEach((me, i) => {
    const other = limbs[1 - i];
    const thigh = region(`${me.side} thigh`, me.thigh), hand = region(`${me.side} hand`, me.hand), shoe = region(`${me.side} foot`, me.shoe);
    const fore = region(`${me.side} forearm`, me.fore, .05), shin = region(`${me.side} shin`, me.shin, .05);
    const theirThigh = region(`${other.side} thigh`, other.thigh), theirShin = region(`${other.side} shin`, other.shin), theirArm = region(`${other.side} upper arm`, other.upper);
    if (i === 0) {
      add(region(thigh.name, me.thigh, .35), region(theirThigh.name, other.thigh, .35), muscle);
      add(shin, theirShin, bony);
      add(fore, region(`${other.side} forearm`, other.fore), bony);
      add(region(`${me.side} upper arm`, me.upper), theirArm, limb);
      add(hand, region(`${other.side} hand`, other.hand), hands);
      add(shoe, region(`${other.side} foot`, other.shoe), feet);
    }
    add(shin, theirThigh, muscle);
    add(shoe, theirShin, bony);
    add(shoe, theirThigh, limb);
    add(fore, theirArm, limb);
    add(hand, region(`${other.side} forearm`, other.fore), bony);
    add(hand, theirArm, bony);
    for (const [name, solid, from] of [['thigh', me.thigh, 0], ['shin', me.shin, 0], ['foot', me.shoe, -1]] as const) {
      for (const owner of [me, other]) {
        const target = owner === me ? solid : name === 'thigh' ? other.thigh : name === 'shin' ? other.shin : other.shoe;
        add(hand, region(`${owner.side} ${name}`, target, from), bony);
        add(fore, region(`${owner.side} ${name}`, target, from), limb);
      }
    }
    // The same leg folded: only the parts away from the knee can press together.
    add(region(shin.name, me.shin, .4), region(thigh.name, me.thigh, 0, .72), fold);
    add(shoe, thigh, muscle);
    add(shoe, torso, fold);
    add(region(shin.name, me.shin, .1), torso, muscle);
    add(region(thigh.name, me.thigh, .45), torso, fold);
    // The same arm folded, and the arm against the ribs away from the armpit.
    add(region(fore.name, me.fore, .45), region(`${me.side} upper arm`, me.upper, 0, .65), muscle);
    add(region(`${me.side} upper arm`, me.upper, .5), torso, armpit);
    add(fore, torso, limb);
    add(hand, torso, bony);
    for (const part of [hand, fore, region(`${me.side} upper arm`, me.upper, .25), shin, shoe, region(thigh.name, me.thigh, .35)]) add(part, head, part.name.endsWith('arm') ? limb : bony);
  });
  add(region('trunk', torso.solid, 0, .75), head, limb);
  return pairs;
}

function bodySolids(pose: Pose, scene: ReturnType<typeof readScene>) {
  return {
    torso: { name: 'trunk', solid: loft(readRings(scene.torso)), from: 0, to: .93 } satisfies Region,
    head: { name: 'head', solid: ellipsoids([child(scene.head, 'occiput'), child(scene.head, 'face')]), from: -1, to: 2 } satisfies Region,
    limbs: scene.limbs.map(({ side, hand, shoe, arm, leg }, i) => {
      const [shoulder, elbow, wrist] = pose.halves[i].arm, [hip, knee, ankle] = pose.halves[i].leg;
      const split = (mesh: Mesh, joint: Vec) => {
        const rings = readRings(mesh);
        const gap = rings.map(({ c }) => Math.hypot(c[0] - joint[0], c[1] - joint[1], c[2] - joint[2]));
        const middle = gap.indexOf(Math.min(...gap));
        return [rings.slice(0, middle + 1), rings.slice(middle)];
      };
      const [upper, fore] = split(arm, elbow), [thigh, shin] = split(leg, knee);
      return {
        side, upper: loft(upper, [shoulder, elbow]), fore: loft(fore, [elbow, wrist]), thigh: loft(thigh, [hip, knee]), shin: loft(shin, [knee, ankle]),
        hand: handSolid(child(hand, 'palm'), child(hand, 'fingers')), shoe: loft(readRings(child(shoe, 'shoe upper'))),
      };
    }),
  };
}

// ---- The whole check ----

const axisX = (q: Quaternion) => new Vector3(1, 0, 0).applyQuaternion(q);
const touching = limits.contactGap.high;
/** How far a light hand on a 1 m rail, pushing or pulling with a tenth of body weight, moves the balance point (cm). */
const railRelief = 10;

export interface CheckOptions { frames?: number; onFrame?(progress: number, readings: readonly Reading[], extra: { com: Vector3; zmp: P2; outside: number }): void }

export function checkMovement(subject: Subject, { frames, onFrame }: CheckOptions = {}): Finding[] {
  const count = frames ?? Math.round(Math.max(80, Math.min(140, subject.duration / .15)));
  const findings = new Findings(count + 1);
  let votes = 0;
  for (let i = 0; i <= 24; i++) votes += rightness(subject.pose(i / 24));
  const secondIsRight = votes > 0;
  const { model, root, show } = subject.open();
  const scene = readScene(root, secondIsRight);
  const props: { name: string; solid: Solid; top?: { y: number; x: P2; z: P2 }; kind: 'box' | 'held' | 'towel' | 'support' | 'grip' | 'solid'; hang?: { mesh: Mesh; reach: number } }[] = [];
  model.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    for (let part: Object3D | null = object; part; part = part.parent) if (part === root) return;
    const { type, parameters } = object.geometry as { type: string; parameters: Record<string, number> };
    const role = object.userData.gym as string | undefined;
    if (role) {
      if (role === 'drawn') return;
      object.updateWorldMatrix(true, false);
      const at = object.getWorldPosition(new Vector3()).multiplyScalar(100);
      const flat = role === 'support' && type === 'BoxGeometry' && Math.abs(object.rotation.x) < .01;
      props.push({ name: object.name, solid: primitive(object)!, kind: role === 'support' ? 'support' : role === 'solid' ? 'solid' : 'grip',
        hang: role === 'hang' ? { mesh: object, reach: parameters.radiusTop * 100 + 2.5 } : undefined,
        top: flat ? { y: at.y + parameters.height * 50, x: [at.x - parameters.width * 50, at.x + parameters.width * 50], z: [at.z - parameters.depth * 50, at.z + parameters.depth * 50] } : undefined });
      Object.defineProperty(props.at(-1)!, 'solid', { get: () => primitive(object)! });
      return;
    }
    const held = Boolean(object.parent?.name.startsWith('held ')) || object.name === 'dowel';
    if (type !== 'BoxGeometry' && !held) return;
    object.updateWorldMatrix(true, false);
    const center = object.getWorldPosition(new Vector3()).multiplyScalar(100);
    // The mat and its stripes lie at or below floor level.
    if (type === 'BoxGeometry' && center.y + parameters.height * 50 < .5) return;
    const solid = primitive(object);
    if (!solid) return;
    props.push({ name: held ? object.name || 'held prop' : object.name || (subject.pose(0).prop ?? 'prop'), solid, kind: held ? 'held' : object.name.includes('towel') ? 'towel' : 'box',
      top: held ? undefined : { y: center.y + parameters.height * 50, x: [center.x - parameters.width * 50, center.x + parameters.width * 50], z: [center.z - parameters.depth * 50, center.z + parameters.depth * 50] } });
    if (held) Object.defineProperty(props.at(-1)!, 'solid', { get: () => primitive(object)! });
  });

  // `slid` is the net travel since this contact began, so there and back again counts once.
  type Track = { points?: Float64Array; slid: P2; turn?: Quaternion };
  const tracks = new Map<string, Track>();
  const track = (name: string) => tracks.get(name) ?? tracks.set(name, { slid: [0, 0] }).get(name)!;
  const joints = new Map<string, Vector3>();
  const still = new Map<string, { since: number; low: number }>();
  const seconds = subject.duration / count;

  try {
    for (let f = 0; f <= count; f++) {
      const p = f / count, pose = subject.pose(p);
      show(p);
      const hands = scene.limbs.map(({ side, hand }) => cloud(`${side} hand`, [child(hand, 'palm'), child(hand, 'fingers')]));
      const shoes = scene.limbs.map(({ side, shoe }) => cloud(`${side} foot`, [child(shoe, 'sole'), child(shoe, 'shoe upper')]));
      const arms = scene.limbs.map(({ side, arm }) => cloud(`${side} arm`, [arm]));
      const legs = scene.limbs.map(({ side, leg }) => cloud(`${side} leg`, [leg]));
      const torso = cloud('trunk', [scene.torso]);
      const head = cloud('head', [child(scene.head, 'occiput'), child(scene.head, 'face')]);
      const all = [...hands, ...shoes, ...arms, ...legs, torso, head];
      const wall = pose.prop === 'wall';

      // Which parts carry load: near the floor, the wall or the top of a prop.
      const support: P2[] = [], carriers = new Set<string>(), railHands = new Set<string>();
      const patch = shoes.map(() => ({ x: 0, z: 0, n: 0 }));
      for (const part of all) {
        const { points, name } = part, shoe = shoes.indexOf(part);
        for (let i = 0; i < points.length; i += 3) {
          const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
          let holds = y < touching;
          if (holds && shoe >= 0) { patch[shoe].x += x; patch[shoe].z += z; patch[shoe].n++; }
          for (const { top } of props) if (top && !holds) {
            holds = y < top.y + 1.2 && y > top.y - 4 && x > top.x[0] && x < top.x[1] && z > top.z[0] && z < top.z[1];
            if (holds && top.y > 60 && name.endsWith('hand')) railHands.add(name.split(' ')[0]);
          }
          if (!holds && name.endsWith('hand')) for (const { hang } of props) {
            if (!hang) continue;
            const rod = hang.mesh, length = (rod.geometry as unknown as { parameters: { height: number } }).parameters.height * 50;
            const local = rod.worldToLocal(new Vector3(x, y, z).multiplyScalar(.01)).multiplyScalar(100);
            holds = Math.hypot(local.x, local.z) < hang.reach && Math.abs(local.y) < length;
            if (holds) { railHands.add(name.split(' ')[0]); break; }
          }
          if (holds) { support.push([x, z]); carriers.add(name); }
          if (wall && z > wallDepth - touching) carriers.add(`${name} on wall`);
        }
      }
      const handsTogether = v(pose.halves[0].arm[2]).distanceTo(v(pose.halves[1].arm[2])) < 9;
      const toeBend = scene.limbs.map(({ shoe }) => {
        const rings = readRings(child(shoe, 'sole')).slice(1, -1).map(({ c }) => new Vector3(...c));
        const [toe, heel] = [rings.at(-1)!.clone().sub(rings.at(-2)!), rings[1].clone().sub(rings[0])];
        return toe.angleTo(heel) * 180 / Math.PI;
      });

      // Joint ranges.
      const quaternion = (part: Object3D) => part.getWorldQuaternion(new Quaternion());
      const readings = measure(pose, secondIsRight, {
        hands: scene.limbs.map(({ hand }) => quaternion(hand)), feet: scene.limbs.map(({ shoe }) => quaternion(shoe)),
        thumbs: scene.limbs.map(({ hand }) => new Vector3(0, 0, Math.sign(child(hand, 'thumb').position.z)).applyQuaternion(quaternion(hand))),
      }, {
        hand: scene.limbs.map(({ side }) => handsTogether || carriers.has(`${side} hand`) || carriers.has(`${side} hand on wall`)),
        foot: scene.limbs.map(({ side }) => carriers.has(`${side} foot`)), toeBend,
      });
      for (const { id, side, value, range, angular } of readings) {
        const slack = angular ? angleTolerance : id === 'spineCurve' ? 1 : .2;
        const limit = value > range.high + slack ? range.high : value < range.low - slack ? range.low : undefined;
        const part = side ? `${side} ${id}` : id, label = side ? `${limits[id].label}, ${side}` : limits[id].label;
        if (limit !== undefined) findings.add(part, label, value, limit, limits[id].unit, p);
      }
      for (const [id, label, ids] of [['trunkCombined', 'Trunk bend, side bend and turn together', ['trunkFlexion', 'trunkSide', 'trunkTurn']],
        ['neckCombined', 'Neck bend, side bend and turn together', ['neckFlexion', 'neckSide', 'neckTurn']]] as const) {
        const share = spineShare(readings, ids);
        if (share > combinedSpineLimit) findings.add(id, label, share, combinedSpineLimit, ' of range', p);
      }

      // Balance and ground forces.
      const push = groundPush(subject, p);
      const moving = !pose.pulls && Math.hypot(push.zmp[0] - push.com.x, push.zmp[1] - push.com.z) > 2;
      // A hand on a rail can also push or pull sideways at rail height, which moves the balance point.
      const held = scene.limbs.filter(({ side }) => railHands.has(side)).length;
      const outside = Math.max(0, outsideHull(moving || pose.pulls ? push.zmp : [push.com.x, push.com.z], support) - held * railRelief);
      if (!support.length) findings.add('support', 'Nothing touches a support', 1, 0, '', p);
      else findings.most(moving ? 'balanceMoving' : 'balanceStatic', outside, p);
      findings.most('friction', Math.hypot(push.force.x, push.force.z) / Math.max(1, push.force.y), p);
      onFrame?.(p, readings, { com: push.com, zmp: push.zmp, outside });
      if ([...carriers].every((name) => name.endsWith('foot'))) kneeLoads(pose);

      function kneeLoads({ halves }: Pose) {
        const feet = patch.map(({ x, z, n }) => n ? new Vector3(x / n, 0, z / n) : undefined);
        const loadShare = [1, 0].map((other, i) => {
          if (!feet[i]) return 0;
          if (!feet[other]) return 1;
          const line = feet[i].clone().sub(feet[other]);
          return Math.max(0, Math.min(1, new Vector3(push.zmp[0], 0, push.zmp[1]).sub(feet[other]).dot(line) / line.lengthSq()));
        });
        halves.forEach(({ leg }, i) => {
          if (!feet[i]) return;
          const knee = v(leg[1]), shin = v(leg[2]).sub(knee).normalize();
          const ahead = axisX(quaternion(scene.limbs[i].shoe));
          ahead.addScaledVector(shin, -ahead.dot(shin)).normalize();
          // N per kg over cm, to Nm per kg.
          const moment = feet[i].clone().sub(knee).cross(push.force).dot(ahead) * loadShare[i] / 1e4;
          findings.most('kneeSideLoad', Math.abs(moment), p, scene.limbs[i].side);
        });
      }

      // Overlap between body parts and with props.
      const solids = bodySolids(pose, scene);
      for (const { a, b, tolerance } of overlapPairs(solids)) {
        const depth = overlap(a.solid, [a.from, a.to], b.solid, [b.from, b.to]);
        if (depth > tolerance) findings.add(`overlap: ${a.name} / ${b.name}`, `Overlap: ${a.name} / ${b.name}`, depth, tolerance, 'cm', p);
      }
      const everything: Region[] = [solids.torso, solids.head, ...solids.limbs.flatMap((limb) => ([['upper arm', limb.upper], ['forearm', limb.fore], ['hand', limb.hand],
        ['thigh', limb.thigh], ['shin', limb.shin], ['foot', limb.shoe]] as const).map(([name, solid]) => ({ name: `${limb.side} ${name}`, solid, from: 0, to: 2 })))];
      for (const prop of props) for (const part of everything) {
        // Hands grip, so the drawn flat hand may sink into what it holds.
        if (prop.kind === 'held' && (part.name.endsWith('hand') || pose.held === undefined && !pose.wand)) continue;
        if (prop.kind === 'grip' && /hand|forearm/.test(part.name)) continue;
        const rests = prop.name === 'chair' || prop.kind === 'support' || prop.kind === 'grip';
        const tolerance = rests && /trunk|thigh|head/.test(part.name) ? overlapTolerance.seat : prop.kind === 'towel' ? 2 : overlapTolerance.prop;
        const depth = overlap(part.solid, [part.from, part.to], prop.solid, [0, 1]);
        if (depth > tolerance) findings.add(`through ${prop.name}: ${part.name}`, `Through the ${prop.name}: ${part.name}`, depth, tolerance, 'cm', p);
      }

      // Floor, wall and squashed tissue.
      for (const part of all) {
        findings.most('throughFloor', -lowest(part), p, part.name);
        if (!wall) continue;
        let deepest = 0;
        for (let i = 2; i < part.points.length; i += 3) deepest = Math.max(deepest, part.points[i] - wallDepth);
        if (deepest > .3) findings.add(`through wall: ${part.name}`, `Through the wall: ${part.name}`, deepest, .3, 'cm', p);
      }
      for (const [name, mesh] of [['trunk', scene.torso], ...scene.limbs.flatMap(({ side, arm, leg }) => [[`${side} arm`, arm], [`${side} leg`, leg]] as const)] as const) {
        findings.most('squash', (mesh.geometry.userData.clampDepth ?? 0) * 100, p, name);
      }

      // Contacts the pose declares, and parts held just clear of the floor.
      pose.contacts.forEach((contact, index) => {
        const onWall = wall && Math.abs(contact[2] - wallDepth) < .5;
        const under = props.find(({ top }) => top && contact[1] < 1 && contact[0] > top.x[0] && contact[0] < top.x[1] && contact[2] > top.z[0] - 1 && contact[2] < top.z[1])?.top?.y ?? 0;
        let gap = 99;
        for (const { points } of all) for (let i = 0; i < points.length; i += 3) {
          const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
          if (onWall) { if (Math.hypot(x - contact[0], y - contact[1]) < 6) gap = Math.min(gap, wallDepth - z); }
          else if (contact[1] < 1) { if (Math.hypot(x - contact[0], z - contact[2]) < 6) gap = Math.min(gap, y - under); }
          else gap = Math.min(gap, Math.hypot(x - contact[0], y - contact[1], z - contact[2]) - 1);
        }
        findings.most('contactGap', gap, p, `point ${index + 1}`);
      });
      // The seat board is thin, so sinking into it is measured from its top.
      for (const { top, name } of props) if (top && name === 'chair' && top.x[1] - top.x[0] > 30 && top.z[1] - top.z[0] > 30) for (const { points, name: part } of [torso, ...legs]) {
        let deepest = 0;
        for (let i = 0; i < points.length; i += 3) {
          const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
          if (y > top.y - 12 && x > top.x[0] && x < top.x[1] && z > top.z[0] && z < top.z[1]) deepest = Math.max(deepest, top.y - y);
        }
        if (deepest > overlapTolerance.seat) findings.add(`through chair: ${part}`, `Sunk into the seat: ${part}`, deepest, overlapTolerance.seat, 'cm', p);
      }
      if (pose.prop === 'chair' && !carriers.has('trunk')) findings.add('seat', 'Hips float above the seat', 1, 0, '', p);
      for (const part of [...hands, ...shoes, torso, head]) {
        // A head on its towel or a hand on a rail is supported there.
        const low = carriers.has(part.name) ? 0 : lowest(part), known = still.get(part.name);
        if (low < limits.hover.high || low > 3 || (known && Math.abs(low - known.low) > .3)) { still.delete(part.name); if (low < limits.hover.high || low > 3) continue; }
        const start = still.get(part.name) ?? { since: p, low };
        still.set(part.name, start);
        if ((p - start.since) * subject.duration > 1) findings.most('hover', low, p, part.name);
      }

      // Sliding and turning. The least-moved touching point tells a slide from a pivot or a roll.
      [...hands, ...shoes].forEach((part, i) => {
        const past = track(part.name);
        let least: P2 | undefined;
        if (past.points) for (let k = 0; k < part.points.length; k += 3) {
          if (part.points[k + 1] > .3 || past.points[k + 1] > .3) continue;
          const moved: P2 = [part.points[k] - past.points[k], part.points[k + 2] - past.points[k + 2]];
          if (!least || Math.hypot(...moved) < Math.hypot(...least)) least = moved;
        }
        past.slid = least ? [past.slid[0] + least[0], past.slid[1] + least[1]] : [0, 0];
        // Report the slide while it happens, not for as long as the part then rests where it ended.
        if (least && Math.hypot(...least) > .05) findings.most('slip', Math.hypot(...past.slid), p, part.name);
        past.points = part.points;
        const turn = quaternion(i < 2 ? scene.limbs[i].hand : scene.limbs[i - 2].shoe);
        if (past.turn) findings.most('turnRate', turn.angleTo(past.turn) * 180 / Math.PI / seconds, p, part.name);
        past.turn = turn;
      });
      pose.halves.forEach(({ arm, leg }, i) => {
        for (const [name, joint, height] of [['knee', leg[1], 7], ['elbow', arm[1], 5]] as const) {
          const key = `${scene.limbs[i].side} ${name}`, at = v(joint);
          if (at.y > height) { joints.delete(key); continue; }
          const start = joints.get(key) ?? joints.set(key, at).get(key)!;
          findings.most('slipJoint', Math.hypot(at.x - start.x, at.z - start.z), p, key);
        }
      });

      // The drawn hand and shoe must stay on the ends of the drawn limbs (joint positions in their own space, metres).
      pose.halves.forEach(({ arm, leg }, i) => {
        const { side, hand, shoe } = scene.limbs[i];
        const gap = (part: Object3D, height: number, joint: Vec) => part.localToWorld(new Vector3(0, height, 0)).multiplyScalar(100).distanceTo(v(joint));
        findings.most('detached', gap(hand, .018, arm[2]), p, `${side} hand`);
        findings.most('detached', Math.min(gap(shoe, .06, leg[2]), gap(shoe, .069, leg[2])), p, `${side} foot`);
      });

      // Rigid bones.
      if (subject.bones) {
        const { bones } = subject;
        pose.halves.forEach(({ arm, leg }, i) => {
          for (const [name, a, b, length] of [['upper arm', arm[0], arm[1], bones.upper], ['forearm', arm[1], arm[2], bones.fore], ['thigh', leg[0], leg[1], bones.thigh], ['shin', leg[1], leg[2], bones.shin]] as const) {
            findings.most('boneLength', Math.abs(v(a).distanceTo(v(b)) - length), p, `${scene.limbs[i].side} ${name}`);
          }
        });
        const spine = pose.spine.map(v);
        findings.most('trunkLength', Math.abs(spine.slice(1).reduce((sum, point, i) => sum + point.distanceTo(spine[i]), 0) - bones.trunk), p);
      }
    }
  } finally { disposeScene(model.scene, model.light); }
  speeds(subject, secondIsRight, findings);
  return findings.list().sort((a, b) => a.from - b.from);
}

/** Speed and acceleration of the joints from finely sampled poses. */
function speeds(subject: Subject, secondIsRight: boolean, findings: Findings) {
  // Steps of a twentieth of a second: a kink in the path shows as its change of speed over that time.
  const steps = Math.round(subject.duration / .05), h = subject.duration / steps;
  const names = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'];
  const read = (i: number) => { const pose = subject.pose(i / steps); return [...pose.halves.flatMap(({ arm, leg }) => [...arm, ...leg]), pose.crown].map(v); };
  let [before, now] = [read(0), read(1)];
  for (let i = 2; i <= steps; i++) {
    const after = read(i);
    after.forEach((point, j) => {
      const name = j === 12 ? 'head' : `${(j >= 6) === secondIsRight ? 'right' : 'left'} ${names[j % 6]}`;
      findings.most('speed', point.distanceTo(now[j]) / h, i / steps, name);
      findings.most('acceleration', point.clone().add(before[j]).addScaledVector(now[j], -2).length() / (h * h) / 100, (i - 1) / steps, name);
    });
    [before, now] = [now, after];
  }
}

