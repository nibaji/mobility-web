import type { ReactNode } from 'react';
import type { Overlay, RenderInstruction } from '../instruction/definition';
import { bridgePose, dimensions } from './movement';
import type { Angle, Point, Variant } from './movement';
import styles from './figure.module.css';

type Pose = ReturnType<typeof bridgePose>;
const skin = '#bc774e';
const skinDark = '#905339';
const leggings = '#373b47';
const leggingsDark = '#252b39';
const shirt = '#172e55';
const hair = '#2f2429';

function Limb({ from, to, width, end, fill, segment, children }: {
  from: Point; to: Point; width: number; end: number; fill: string; segment?: string; children?: ReactNode;
}) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
  const outline = `M 0 ${-width} C ${length * .25} ${-width * 1.1}, ${length * .73} ${-end}, ${length} ${-end}
    A ${end} ${end} 0 0 1 ${length} ${end}
    C ${length * .62} ${end}, ${length * .18} ${width * 1.17}, 0 ${width}
    A ${width} ${width} 0 0 1 0 ${-width} Z`;
  return <g data-segment={segment} transform={`translate(${from.x} ${from.y}) rotate(${angle})`}>
    <path d={outline} fill={fill} />
    {children}
  </g>;
}

function Shoe({ at, side }: { at: Point; side: string }) {
  return <g data-contact={side} transform={`translate(${at.x} ${at.y})`}>
    <path d="M-8-8Q0-12 8-5L17 3Q35 4 34 12L-9 12Q-12 6-8-8Z" fill="#d9e1cd" stroke="#303e3b" strokeWidth="1.2" />
    <path d="M-9 12H33L31 16H-8Z" fill="#53635c" />
    <path d="M8-3l-4 6m9-4-4 6m9-4-4 5" stroke="#647767" strokeWidth="1.4" />
  </g>;
}

function SideHead() {
  return <g>
    <path d="M126 180L104 178L104 196L141 201L143 183Z" fill={skinDark} />
    <path d="M93 210C72 210 63 197 66 181C63 174 68 168 74 168C79 156 96 152 109 158L117 174L115 181L120 189Q120 198 109 204Z" fill={hair} />
    <path d="M80 175Q82 162 91 161Q94 151 99 153L103 162Q116 163 117 170L117 178Q113 187 105 192L98 203L83 199Q76 185 80 175Z" fill={skin} />
    <path d="M78 182Q70 188 76 203Q91 214 105 203L101 195Q88 195 89 180Q85 169 94 160L84 160Z" fill={hair} />
    <circle cx="67" cy="196" r="11" fill={hair} />
    <path d="M75 199Q82 207 94 207M89 167Q76 181 81 191" fill="none" stroke="#695052" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M97 166l3 3m12-1 1 5" stroke="#51323a" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M92 189q6-5 8 2q0 6-5 6" fill={skinDark} />
    <circle cx="95" cy="195" r="1.6" fill="#ecd7a8" />
  </g>;
}

function SidePose({ pose, overlay }: { pose: Pose; overlay?: Overlay }) {
  const { shoulder, hip, knee, ankle, arch } = pose;
  const spine = {
    x: shoulder.x + (hip.x - shoulder.x) * .63,
    y: shoulder.y + (hip.y - shoulder.y) * .63 - arch,
  };
  return <>
    <g transform="translate(13 0)" data-projection="far-leg">
      <Limb from={hip} to={knee} width={19} end={13} fill={leggingsDark} segment="far-thigh" />
      <Limb from={knee} to={ankle} width={13} end={7} fill={leggingsDark} segment="far-shin" />
      <Shoe at={ankle} side="far-foot" />
    </g>
    <SideHead />
    <path d={`M133 173 Q156 163 ${spine.x} ${spine.y - 22}
      Q${hip.x - 22} ${hip.y - 21} ${hip.x - 3} ${hip.y - 17}
      L${hip.x + 3} ${hip.y + 19} Q${spine.x} ${spine.y + 12} 157 210 Q130 216 126 194Z`} fill={shirt} />
    <path d={`M153 174 Q${spine.x} ${spine.y - 17} ${hip.x - 11} ${hip.y - 14}`} fill="none" stroke="#46648a" strokeWidth="1.7" />
    <Limb from={hip} to={knee} width={22} end={14} fill={leggings} segment="near-thigh">
      <path d="M8 12Q44 14 87 8" stroke="#626778" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </Limb>
    <Limb from={knee} to={ankle} width={14} end={8} fill={leggings} segment="near-shin">
      <path d="M15 8Q47 11 87 5" stroke="#626778" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </Limb>
    <Shoe at={ankle} side="near-foot" />
    <Limb from={{ x: 146, y: 191 }} to={{ x: 195, y: 203 }} width={10} end={6.5} fill={skin} />
    <Limb from={{ x: 195, y: 203 }} to={{ x: 241, y: 207 }} width={6.5} end={4.5} fill={skin} />
    <path d="M239 203Q252 200 259 205L258 209L241 212Z" fill={skin} />
    <path d="M136 181q15-4 27 7l-4 15q-15 1-24-8Z" fill="#24436d" />
    {overlay === 'alignment' && <g className={styles.overlay}>
      <path d={`M${shoulder.x} ${shoulder.y} Q${spine.x} ${spine.y - arch * .38} ${hip.x} ${hip.y}
        L${knee.x} ${knee.y} ${ankle.x} ${ankle.y}`} />
      {[['shoulder', shoulder], ['hip', hip], ['knee', knee], ['ankle', ankle]].map(([joint, point]) =>
        <circle key={joint as string} cx={(point as Point).x} cy={(point as Point).y} r="4" />)}
    </g>}
    {overlay === 'contacts' && <g className={styles.overlay}>
      {[['head', 94, 210], ['shoulders', 144, 209], ['hands', 250, 210], ['feet', 374, 212]].map(([part, x, y]) =>
        <circle key={part as string} cx={x as number} cy={y as number} r="5" />)}
      {pose.liftAmount < .001 && <circle cx={hip.x} cy={212} r="5" />}
    </g>}
    {overlay === 'effort' && <ellipse className={styles.effort} cx={hip.x - 4} cy={hip.y + 7} rx="19" ry="15" />}
  </>;
}

function feetProjection(point: Point, lateral: number): Point {
  return { x: 240 + lateral, y: 177 + (point.x - 240) * .32 + (point.y - 190) * .87 };
}

function FeetPose({ pose, overlay }: { pose: Pose; overlay?: Overlay }) {
  const center = feetProjection(pose.hip, 0);
  return <>
    <ellipse cx="240" cy="123" rx="20" ry="18" fill={hair} />
    <ellipse cx="240" cy="128" rx="15" ry="18" fill={skin} />
    <path d="M224 126Q224 103 247 108Q257 111 255 125Q248 113 231 119Z" fill={hair} />
    <path d={`M208 144Q235 128 270 143L270 ${center.y}Q240 ${center.y + 17} 209 ${center.y}Z`} fill={shirt} />
    <Limb from={{ x: 208, y: 146 }} to={{ x: 186, y: 197 }} width={9} end={5} fill={skin} />
    <Limb from={{ x: 272, y: 146 }} to={{ x: 294, y: 197 }} width={9} end={5} fill={skin} />
    <ellipse cx="240" cy={center.y} rx="37" ry="18" fill={leggings} />
    {[-1, 1].map((side) => {
      const hip = feetProjection(pose.hip, dimensions.halfStance * side);
      const knee = feetProjection(pose.knee, (dimensions.halfStance - pose.drift) * side);
      const ankle = feetProjection(pose.ankle, dimensions.halfStance * side);
      return <g key={side}>
        <Limb from={hip} to={knee} width={16} end={11} fill={leggings} />
        <Limb from={knee} to={ankle} width={11} end={7} fill={leggingsDark} />
        <path d={`M${ankle.x - 9} ${ankle.y - 5} h18 l3 12 q-12 10 -24 0Z`} fill="#d9e1cd" stroke="#303e3b" strokeWidth="1.2" />
        {overlay === 'alignment' && <g className={styles.overlay}>
          <path d={`M${ankle.x} 109 V${ankle.y} M${hip.x} ${hip.y} L${knee.x} ${knee.y} ${ankle.x} ${ankle.y}`} />
          <circle cx={knee.x} cy={knee.y} r="4" />
          <circle cx={hip.x} cy={hip.y} r="4" />
        </g>}
        {overlay === 'contacts' && <circle className={styles.contact} cx={ankle.x} cy={ankle.y + 8} r="5" />}
      </g>;
    })}
  </>;
}

export function Instructor({ progress, angle, variant, overlay }: RenderInstruction<Angle, Variant>) {
  const pose = bridgePose(progress, variant);
  return <svg className={styles.illustration} viewBox="0 0 480 270" role="img"
    aria-label={angle === 'side' ? 'Maya demonstrating a glute bridge from the side' : 'Foot-end alignment diagram of Maya demonstrating a glute bridge'}>
    <rect width="480" height="270" fill="var(--studio)" />
    <circle cx="395" cy="55" r="62" fill="var(--studio-light)" />
    <path d="M0 223H480V270H0Z" fill="var(--studio-floor)" />
    <path d="M0 223H480M22 244H458M0 260H480" stroke="var(--studio-line)" strokeWidth="1" />
    {angle === 'side' ? <>
      <path d="M54 212H421L441 231H33Z" fill="#496e60" />
      <path d="M33 231H441V235H33Z" fill="#33574b" />
      <path d="M54 223H421" stroke="#678b7b" fill="none" />
      <SidePose pose={pose} overlay={overlay} />
    </> : <>
      <path d="M162 133H318L354 236H126Z" fill="#496e60" />
      <path d="M126 236H354V240H126Z" fill="#33574b" />
      <FeetPose pose={pose} overlay={overlay} />
    </>}
  </svg>;
}

