// End-range limits used by the biomechanics checker (check.ts).
//
// SOURCE OF THE NUMBERS: recalled from memory of commonly taught adult ranges (AAOS/AMA style goniometry
// tables, weight-bearing lunge studies, the usual clinical teaching on two-joint muscles). They were NOT looked up while writing
// this file and nobody has reviewed them. They are engineering limits for a drawn figure: the far end
// of what a mobile healthy adult reaches with help from body weight or a hand, not a target and not
// clinical advice. Where sources differ the wider figure is used, so a failure means "clearly past
// end range", not "less than ideal".
//
// Zero is the anatomical position (standing, palms forward) except forearm turn, whose zero is thumb up.
// Angles are in the frame of the proximal segment (pelvis for the hip, ribcage for the arm), so they
// mean the same standing, kneeling, prone and supine.

export interface Range { low: number; high: number }
export interface LimitRow extends Range { label: string; unit: string; positive: string; basis: string }

const row = (label: string, low: number, high: number, positive: string, basis: string, unit = '°'): LimitRow =>
  ({ label, low, high, unit, positive, basis });

export const limits = {
  neckFlexion: row('Neck flexion', -70, 60, 'chin to chest', 'recalled: flexion 45-60, extension 45-75'),
  neckSide: row('Neck side bend', -45, 45, 'to the right', 'recalled: 45 each way'),
  neckTurn: row('Neck turn', -80, 80, 'to the right', 'recalled: 60-80 each way'),
  trunkFlexion: row('Trunk flexion (pelvis to upper ribs)', -50, 100, 'forward', 'recalled: lumbar 60 + thoracic 35-40 forward; lumbar 25-30 + thoracic 20-25 back'),
  trunkSide: row('Trunk side bend', -45, 45, 'to the right', 'recalled: 35 thoracolumbar goniometry; 40-45 summed over segments'),
  trunkTurn: row('Trunk turn (pelvis to shoulder line)', -55, 55, 'to the right', 'recalled: 45 thoracolumbar, plus 10 for the shoulder blades sliding, which the shoulder line includes'),
  spineCurve: row('Local spine bend per 10 cm', 0, 45, 'any direction', 'estimate: about 15 per lumbar segment of 3.5 cm', '°/10cm'),
  girdleLift: row('Shoulder blade lift', -3, 9, 'toward the ear', 'recalled: shrug about 7-10 cm at the outer end, depression 2-3 cm', 'cm'),
  girdleForward: row('Shoulder blade forward slide', -5, 8, 'forward', 'recalled: protraction about 6-8 cm, retraction 4-5 cm', 'cm'),
  girdleWidth: row('Shoulder joint distance from midline', 8.5, 18.5, 'outward', 'recalled: adult shoulder joints sit 16-18 cm out; the lesson rig is drawn at 13 and the bridge at 17.4', 'cm'),
  overheadLift: row('Shoulder blade lift with the arm overhead', 2, 9, 'toward the ear', 'recalled: the blade supplies about a third of overhead reach. Above 120 of arm lift the joint must rise, 2 cm by 180; low end scales from 0 at 120', 'cm'),
  armBehind: row('Upper arm behind the frontal plane', 0, 60, 'backward', 'recalled: extension 50-60 hanging, 45 at shoulder height, less overhead'),
  armAcross: row('Upper arm past the midline plane', 0, 50, 'toward the other side', 'recalled: horizontal adduction 130-135 from the side, so 45-50 past straight ahead; 20 behind the back'),
  armTurn: row('Upper arm rotation', -110, 85, 'outward (see armTurnRange)', 'recalled: hanging 80-90 out, 70-110 in; at shoulder height 100-110 out, 70-75 in'),
  elbow: row('Elbow bend', -5, 152, 'bent', 'recalled: 145-155'),
  forearmTurn: row('Forearm turn', -88, 92, 'palm up', 'recalled: 80-90 each way, zero is thumb up'),
  wristBend: row('Wrist bend', -90, 75, 'hand back (extension)', 'recalled: extension 70-75 active, flexion 80-90'),
  wristBendLoaded: row('Wrist bend, pressed by a surface or the other hand', -92, 95, 'hand back (extension)', 'recalled: about 90 with body weight over a flat hand'),
  wristSide: row('Wrist side bend', -40, 25, 'toward the thumb', 'recalled: 20-25 radial, 30-40 ulnar'),
  hipFlexion: row('Hip flexion', -30, 135, 'forward', 'recalled: 120-135 knee bent, 20-30 extension (hipFlexionRange narrows both ends)'),
  hipSide: row('Hip abduction', -35, 80, 'outward', 'recalled: 45-50 straight, 70-80 flexed; adduction 30-35'),
  hipTurn: row('Hip rotation', -50, 80, 'outward', 'recalled: 45-50 each way; estimate 80 out when flexed and abducted, as in tailor sitting or a figure four; less inward in deep flexion'),
  legTurn: row('Straight leg turn-out (hip and shin together)', -55, 65, 'outward', 'recalled: hip 45-50 plus 10-15 below it'),
  knee: row('Knee bend', -5, 160, 'bent', 'recalled: 140 active, 155-160 kneeling on the heels; less with the hip extended'),
  kneeSideways: row('Nearly straight knee, sideways bend', -10, 10, 'shin outward', 'recalled: a few degrees; the rest is reading error'),
  shinTwist: row('Foot turned from the knee', -35, 45, 'toes outward', 'recalled: bent to 90 the shin turns 30-40 out and 20-30 in, plus a little in the foot; about 15 when straight'),
  ankle: row('Ankle bend', -58, 25, 'toes up', 'recalled: 20-25 up, 50-55 down'),
  ankleLoaded: row('Ankle bend, foot planted', -60, 42, 'toes up', 'recalled: 35-45 in a weight-bearing lunge with the knee bent, 25-30 with it straight'),
  footRoll: row('Foot roll', -22, 38, 'sole inward', 'recalled: inversion 30-35, eversion 15-20'),
  toes: row('Toe bend at the ball of the foot', 0, 75, 'toes up', 'recalled: 65-90 standing on the toes'),
  balanceStatic: row('Centre of mass outside the support', 0, 1, 'outside', 'physics; 1 cm for modelling error', 'cm'),
  balanceMoving: row('Zero-moment point outside the support', 0, 2, 'outside', 'physics; 2 cm for modelling and differencing error', 'cm'),
  friction: row('Sideways push over weight', 0, .6, 'any', 'estimate: shoe on a mat or floor holds about .6-.9', ''),
  kneeSideLoad: row('Sideways bending load at the knee', 0, 1, 'any', 'recalled: walking peaks near .4-.6 Nm/kg, landing passes 1', ' Nm/kg'),
  speed: row('Joint speed', 0, 450, 'any', 'estimate: brisk swing 3-4 m/s; throwing is far beyond it', 'cm/s'),
  acceleration: row('Joint acceleration', 0, 40, 'any', 'estimate: 4 g at the hand or foot for controlled exercise', 'm/s²'),
  turnRate: row('Hand or foot turning speed', 0, 600, 'any', 'estimate: faster than any controlled move; catches flips', '°/s'),
  slip: row('Planted hand or foot slides, per contact', 0, 3, 'any', 'estimate: a shift of the skin and sole', 'cm'),
  slipJoint: row('Resting knee or elbow slides, per contact', 0, 5, 'any', 'estimate: includes rolling over the joint', 'cm'),
  contactGap: row('Declared contact floats', 0, 1, 'gap', 'drawing tolerance', 'cm'),
  hover: row('Still body part hovers just off the floor', 0, .8, 'gap', 'a part held still 0.8-3 cm up reads as a mistake', 'cm'),
  throughFloor: row('Below the floor', 0, .3, 'depth', 'drawing tolerance', 'cm'),
  squash: row('Pressed flat by the floor or wall', 0, 1.5, 'depth', 'estimate: buttock, thigh and back tissue', 'cm'),
  detached: row('Hand or foot drawn away from its joint', 0, 1.5, 'gap', 'drawing tolerance; soft tissue under a palm or heel moves the joint about 1 cm', 'cm'),
  boneLength: row('Bone length error', 0, .6, 'any', 'rigid bones', 'cm'),
  trunkLength: row('Trunk length error', 0, 2, 'any', 'the spine barely changes length', 'cm'),
} satisfies Record<string, LimitRow>;

export type LimitId = keyof typeof limits;

/** Allowed reading error in degrees (joint centres and rigid hands are approximations). */
export const angleTolerance = 2;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
/** Piecewise linear through [x, y] points. */
function curve(x: number, points: readonly (readonly [number, number])[]) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    if (x <= x1) return mix(y0, y1, (x - x0) / (x1 - x0));
  }
  return points.at(-1)![1];
}

// ---- Combined limits: one joint's range depends on another ----

/** Hamstrings: a straight knee stops the hip near 95. Rectus femoris: a folded knee takes hip extension away. */
export const hipFlexionRange = (knee: number): Range => ({
  low: curve(knee, [[0, -30], [60, -30], [120, -18], [150, -10]]),
  high: curve(knee, [[0, 95], [30, 107], [60, 120], [90, 130], [110, 135]]),
});
/** The hip opens further when flexed. */
export const hipSideRange = (flexion: number): Range => ({ low: -35, high: curve(flexion, [[0, 50], [90, 80]]) });
/** Turn-out grows with flexion and opening together (tailor sitting); turn-in shrinks in deep flexion. */
export const hipTurnRange = (flexion: number, side: number): Range => ({
  low: curve(flexion, [[90, -50], [130, -30]]),
  high: 50 + 30 * clamp(flexion / 80) * clamp(side / 35),
});
/** Straight hip and fully folded knee: the front of the thigh runs out of length. */
export const kneeRange = (hipFlexion: number): Range => ({ low: -5, high: curve(hipFlexion, [[-25, 130], [0, 150], [40, 160]]) });
/** The shin only turns under a bent knee. */
export const shinTwistRange = (knee: number): Range => ({ low: curve(knee, [[15, -15], [90, -35]]), high: curve(knee, [[15, 18], [90, 45]]) });
/** The calf crosses the knee, so a straight knee costs the ankle some range. */
export const ankleRange = (knee: number, loaded: boolean): Range => loaded
  ? { low: limits.ankleLoaded.low, high: curve(knee, [[0, 30], [40, 42]]) } : limits.ankle;

/** `elevation` is measured from hanging. */
export const armBehindMax = (elevation: number) => curve(elevation, [[0, 60], [60, 60], [90, 48], [135, 32], [180, 18]]);
export const armAcrossMax = (elevation: number, forward: number) =>
  mix(22, curve(elevation, [[0, 40], [60, 50], [100, 50], [180, 30]]), (forward + .1) / .4);

/**
 * Upper-arm rotation limits. `plane` is the direction the arm is lifted in (0 out to the side, 90 straight ahead). The value is measured
 * from the direction in which `plane` increases, so at shoulder height 0 is a level forearm, +90 is a
 * forearm pointing up, in every plane. Close to hanging and close to overhead the lifting plane has no
 * meaning, so the limits are fixed to the ribcage there and blended in between.
 */
export function armTurnRange(elevation: number, plane: number): Range {
  const hanging = { low: limits.armTurn.low + plane, high: limits.armTurn.high + plane };
  // Behind the body the arm can turn in until the forearm crosses the back, and hardly out.
  const behind = clamp((-20 - plane) / 70);
  const level = { low: mix(-78, limits.armTurn.low - 90, behind), high: mix(115, limits.armTurn.high - 90, behind) };
  const overhead = { low: -25 - plane, high: 205 - plane };
  if (elevation <= 90) {
    const t = clamp((elevation - 15) / 60);
    return { low: mix(hanging.low, level.low, t), high: mix(hanging.high, level.high, t) };
  }
  const t = clamp((elevation - 100) / 60);
  return { low: mix(level.low, overhead.low, t), high: mix(level.high, overhead.high, t) };
}

/** Flexion, side bend and turn share the same discs and joints: near the end of one, the others shrink. */
export const combinedSpineLimit = 1.35;

// Soft-tissue tolerances for mesh overlap, in centimetres. Estimates: hard on hard (hands, shins, head) about 1,
// muscle on muscle 1.5 to 2.5, calf into thigh and thigh into belly 4.5. The rig draws the shoulders 13 cm from the
// midline and the ribs up to 15 cm, so a plainly hanging upper arm already overlaps the ribs by 2.8 cm (`armpit` allows for that).
export const overlapTolerance = {
  bony: 1, limb: 1.5, hands: 2, feet: 1.2, muscle: 2.5, armpit: 3.5, fold: 4.5, prop: 1, seat: 2.5,
};
