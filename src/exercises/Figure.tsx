import type { RenderInstruction } from '../instruction/definition';
import { along, midpoint, sub, unit } from './rig';
import type { Pose, Vec } from './rig';
import styles from '../bridge/figure.module.css';
import { elbowRadius, handRadius, sideDepthScale, wallDepth } from './upright';
import { exercisePose } from './movement';
import type { Example, MovementId, View } from './movement';
export type { Example, MovementId, View } from './movement';

type Point = readonly [number,number];
type Project = (point: Vec) => Point;
const navy = '#203b62';
const navyLight = '#416286';
const graphite = '#404653';
const graphiteFar = '#2f3542';
const skin = '#bd7952';
const skinFar = '#a4674a';
const hair = '#382b31';

function camera(view: View, floor: boolean, id: MovementId): Project {
  if (id === 18 && view === 'front') return ([x,y,z]) => [240+x*1.55,232-y*1.58+z*.12];
  if (id === 19 && view === 'side') return ([,y,z]) => [240+z*1.25,226-y*1.18];
  if (id === 10 && view === 'rear') return ([x,y,z]) => [240-x*2.05,134-z*1.12-y*.85];
  if (view === 'overhead') return ([x,,z]) => [240+x*1.07,117-z*1.07];
  if (view === 'side') return ([,y,z]) => [240+z*(floor ? 1.78 : sideDepthScale),226-y*(floor ? 1.78 : 1.12)];
  if (view === 'rear') return ([x,y,z]) => [240-x*1.6,145-z*.9-y*.85];
  return ([x,y,z]) => [240+x*(floor ? 1.5 : 1.18),226-y*1.12 + z*.17];
}

function path(points: readonly Point[]) {
  return points.map(([x,y],index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
}

function Bone({ from, to, width, tip, color, project }: {
  from: Vec; to: Vec; width: number; tip: number; color: string; project: Project;
}) {
  const [x,y] = project(from);
  const [ex,ey] = project(to);
  const angle = Math.atan2(ey-y,ex-x)*180/Math.PI;
  const length = Math.hypot(ex-x,ey-y);
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <path d={`M0 ${-width} Q${length*.54} ${-width} ${length} ${-tip} A${tip} ${tip} 0 0 1 ${length} ${tip} Q${length*.54} ${width} 0 ${width} A${width} ${width} 0 0 1 0 ${-width}Z`} fill={color} />
  </g>;
}

function Surface({ pose, project, angle }: { pose: Pose; project: Project; angle: View }) {
  const point = (x: number,y: number,z: number) => project([x,y,z]);
  const mat = angle === 'side'
    ? `M10 226H462L474 235H4Z`
    : path([point(-55,0,-130),point(55,0,-130),point(55,0,86),point(-55,0,86)]) + 'Z';
  const wallStroke = 4;
  const sideWallDepth = wallDepth + wallStroke / (2 * sideDepthScale);
  const wall = angle === 'side'
    ? path([point(0,0,sideWallDepth),point(0,179,sideWallDepth)])
    : path([point(-75,0,wallDepth),point(-75,179,wallDepth),point(75,179,wallDepth),point(75,0,wallDepth)]);
  return <>
    {angle !== 'overhead' && angle !== 'rear' && <path d="M0 226H480V270H0Z" fill="var(--studio-floor)" />}
    {pose.floor && <path d={mat} fill="#698679" opacity=".77" />}
    {pose.prop === 'wall' && <path d={wall} stroke="#718b80" strokeWidth={wallStroke} fill="none" opacity=".55" />}
    {pose.prop === 'chair' && <g stroke="#6a7d74" strokeWidth="5" fill="none" strokeLinejoin="round">
      <path d={angle === 'side'
        ? path([point(0,94,-39),point(0,46,-39),point(0,46,23),point(0,0,23)]) + path([point(0,46,-39),point(0,0,-39)])
        : path([point(-22,0,-14),point(-22,46,-14),point(22,46,-14),point(22,0,-14)])} />
    </g>}
    {pose.prop === 'rail' && <g stroke="#658078" strokeWidth="5" fill="none" strokeLinecap="round">
      <path d={path([point(-68,0,18),point(-68,105,18),point(-28,105,18)])} />
    </g>}
  </>;
}

function Maya({ id, pose, project, angle, overlay }: { id: MovementId; pose: Pose; project: Project; angle: View; overlay?: RenderInstruction<View,Example>['overlay'] }) {
  const chest = pose.spine.at(-1)!;
  const headAxis = unit(sub(pose.crown,chest));
  const head = along(chest,headAxis,18);
  const faceDirection = unit(pose.face);
  const nose = along(head,faceDirection,8);
  const back = along(head,faceDirection,-6);
  const [headX,headY] = project(head);
  const [noseX,noseY] = project(nose);
  const supineFloor = Boolean(pose.floor) && faceDirection[1] > .5;
  const [bunX,bunY] = project(supineFloor ? along(head,headAxis,10) : along(back,headAxis,-3));
  const torso = pose.spine.map(project);
  const hipPoints = pose.halves.map((half) => project(half.leg[0]));
  const shoulders = pose.halves.map((half) => project(half.arm[0]));
  const side = angle === 'side';
  const perspective = side || pose.floor ? 1 : 0;
  const frontDepthSwap = id === 16 && angle === 'front' && pose.halves[0].leg[2][2] > pose.halves[1].leg[2][2];

  function limbs(index: number) {
    const legIndex = frontDepthSwap ? 1 - index : index;
    const [s,e,w] = pose.halves[index].arm;
    const { leg: [h,k,a], foot } = pose.halves[legIndex];
    const color = legIndex === 0 && side ? graphiteFar : graphite;
    const arm = index === 0 && side ? skinFar : skin;
    return <g key={index}>
      <Bone from={h} to={k} width={12+perspective} tip={8} color={color} project={project} />
      <Bone from={k} to={a} width={8} tip={5} color={color} project={project} />
      <Bone from={a} to={foot} width={5} tip={4} color="#e2e8d8" project={project} />
      <Bone from={s} to={e} width={7} tip={elbowRadius} color={arm} project={project} />
      <Bone from={e} to={w} width={elbowRadius} tip={handRadius} color={arm} project={project} />
      <Bone from={s} to={along(s,sub(e,s),9)} width={8.7} tip={7} color={navy} project={project} />
    </g>;
  }

  return <>
    {limbs(0)}
    <path d={path(hipPoints)} stroke={graphite} strokeWidth={side ? 28 : 22} strokeLinecap="round" />
    <path d={path(torso)} stroke={navy} strokeWidth={side ? 30 : 32} strokeLinecap="round" fill="none" />
    <path d={path(shoulders)} stroke={navy} strokeWidth="25" strokeLinecap="round" />
    <path d={path(torso.map(([x,y]) => [x-3,y-3]))} stroke={navyLight} strokeWidth="1.4" fill="none" />
    {limbs(1)}
    <Bone from={chest} to={head} width={5} tip={5.4} color={skinFar} project={project} />
    <ellipse cx={headX} cy={headY} rx={side ? 13 : 11} ry={side ? 12 : 14} fill={hair} />
    {(angle !== 'rear' && angle !== 'overhead' || pose.face[1] > .7) &&
      <ellipse cx={midpoint([headX,headY,0],[noseX,noseY,0])[0]} cy={(headY+noseY)/2} rx="8" ry="10" fill={skin} />}
    <circle cx={bunX} cy={bunY} r="5.8" fill={hair} />
    {(angle === 'side' || angle === 'front') && <circle cx={noseX} cy={noseY-2} r="1.25" fill="#522f2b" />}
    {pose.wand && <path d={path(pose.wand.map(project))} stroke="#a66234" strokeWidth="5" strokeLinecap="round" />}
    {pose.blades && angle === 'rear' && pose.blades.map((blade,index) => {
      const [x,y] = project(blade);
      return <path key={index} d={`M${x-5} ${y-7} l10 1 -4 14 z`} fill="#f2c66d" stroke="#293b43" strokeWidth="1.3" />;
    })}
    {overlay === 'alignment' && <g className={styles.overlay}>
      <path d={path(torso)} />{pose.halves.map((half,index) => <g key={index}>
        <path d={path(half.arm.map(project))} /><path d={path(half.leg.map(project))} />
        {[half.arm[1],half.leg[1]].map((point,joint) => {
          const [x,y] = project(point);
          return <circle key={joint} cx={x} cy={y} r="3" />;
        })}
      </g>)}
    </g>}
    {overlay === 'contacts' && <g className={styles.overlay}>{pose.contacts.map((point,index) => {
      const [x,y] = project(point);
      return <circle key={index} cx={x} cy={y} r="4.5" />;
    })}</g>}
    {overlay === 'effort' && <ellipse className={styles.effort} cx={project(pose.effort)[0]} cy={project(pose.effort)[1]} rx="16" ry="12" />}
  </>;
}

export function ExerciseFigure({ id, label, progress, angle, variant, overlay }: RenderInstruction<View,Example> & { id: MovementId; label: string }) {
  const pose = exercisePose(id, progress, variant);
  const project = camera(angle, pose.floor ?? false,id);
  return <svg className={styles.illustration} viewBox="0 0 480 270" role="img" aria-label={`${label} · ${angle} view`}>
    <rect width="480" height="270" fill="var(--studio)" />
    <circle cx="395" cy="55" r="62" fill="var(--studio-light)" />
    <Surface pose={pose} project={project} angle={angle} />
    <Maya id={id} pose={pose} project={project} angle={angle} overlay={overlay} />
  </svg>;
}
