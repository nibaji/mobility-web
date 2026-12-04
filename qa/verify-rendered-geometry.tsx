import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Instructor } from '../src/bridge/Instructor';
import { ExerciseFigure } from '../src/exercises/Figure';
import { exercises } from '../src/catalogue';
import type { View } from '../src/exercises/movement';

function measure(markup: string, segment: string) {
  const path = markup.match(new RegExp(`data-segment="${segment}"[^>]*><path d="([^"]+)"`))?.[1];
  assert.ok(path, `Missing emitted limb: ${segment}`);
  const length = Number(path.match(/, ([\d.]+) -[\d.]+\s+A/)?.[1]);
  assert.ok(Number.isFinite(length), `Cannot read limb endpoint: ${segment}`);
  return length;
}

function footTransforms(markup: string) {
  return Array.from(markup.matchAll(/data-contact="(?:near|far)-foot" transform="([^"]+)"/g), ([, transform]) => transform);
}

function extractRenderedPoints(markup: string) {
  const points: Array<[number, number]> = [];
  for (const m of markup.matchAll(/translate\(([\d.-]+)\s+([\d.-]+)\)\s*rotate\(([\d.-]+)\)">\s*<path d="M0\s+[\d.-]+\s+Q[\d.-]+\s+[\d.-]+\s+([\d.-]+)/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    const deg = Number(m[3]) * Math.PI / 180;
    const len = Number(m[4]);
    points.push([x, y], [x + len * Math.cos(deg), y + len * Math.sin(deg)]);
  }
  for (const m of markup.matchAll(/<(?:circle|ellipse)[^>]*cx="([\d.-]+)"[^>]*cy="([\d.-]+)"/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (x === 395 && y === 55) continue;
    points.push([x, y]);
  }
  return points;
}

function extractSegments(markup: string) {
  const segs: Array<[[number, number], [number, number]]> = [];
  for (const m of markup.matchAll(/translate\(([\d.-]+)\s+([\d.-]+)\)\s*rotate\(([\d.-]+)\)">\s*<path d="M0\s+[\d.-]+\s+Q[\d.-]+\s+[\d.-]+\s+([\d.-]+)/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    const deg = Number(m[3]) * Math.PI / 180;
    const len = Number(m[4]);
    segs.push([[x, y], [x + len * Math.cos(deg), y + len * Math.sin(deg)]]);
  }
  return segs;
}

function extractEllipses(markup: string) {
  return Array.from(
    markup.matchAll(/<ellipse[^>]*cx="([\d.-]+)"[^>]*cy="([\d.-]+)"[^>]*rx="([\d.-]+)"[^>]*ry="([\d.-]+)"/g),
    (m) => ({ cx: Number(m[1]), cy: Number(m[2]), rx: Number(m[3]), ry: Number(m[4]) }),
  );
}

function segDist2D(a: [number, number], b: [number, number], c: [number, number], d: [number, number]) {
  let min = Infinity;
  for (let i = 0; i <= 16; i++) {
    const px = a[0] + (b[0] - a[0]) * i / 16;
    const py = a[1] + (b[1] - a[1]) * i / 16;
    for (let j = 0; j <= 16; j++) {
      const qx = c[0] + (d[0] - c[0]) * j / 16;
      const qy = c[1] + (d[1] - c[1]) * j / 16;
      min = Math.min(min, Math.hypot(px - qx, py - qy));
    }
  }
  return min;
}

function parsePathPoints(d: string): Array<[number, number]> {
  return Array.from(d.matchAll(/[ML]([\d.-]+)\s+([\d.-]+)/g), (m) => [Number(m[1]), Number(m[2])]);
}

function maxPointShift(markupA: string, markupB: string) {
  const ptsA = extractRenderedPoints(markupA);
  const ptsB = extractRenderedPoints(markupB);
  assert.equal(ptsA.length, ptsB.length, 'Comparison point count mismatch');
  let maxShift = 0;
  for (let i = 0; i < ptsA.length; i++) {
    maxShift = Math.max(maxShift, Math.hypot(ptsA[i][0] - ptsB[i][0], ptsA[i][1] - ptsB[i][1]));
  }
  return maxShift;
}

export function verifyRenderedGeometry() {
  const stationary = ['translate(362 197)', 'translate(362 197)'];
  const segments = [['near-thigh', 105], ['far-thigh', 105], ['near-shin', 100], ['far-shin', 100]] as const;
  const samples = [0, .05, .0833, .1667, .25, .39, .53, .6667, .75, .9, 1];
  for (const variant of ['standard', 'arch', 'partial'] as const) {
    for (const progress of samples) {
      const markup = renderToStaticMarkup(<Instructor progress={progress} angle="side" variant={variant} />);
      for (const [name, expected] of segments) assert.ok(Math.abs(measure(markup, name) - expected) < 1e-7);
      assert.deepEqual(footTransforms(markup), stationary);
      assert.match(markup, /transform="translate\(13 0\)" data-projection="far-leg"/);
    }
  }

  const standard = renderToStaticMarkup(<Instructor progress={.4} angle="feet" variant="standard" overlay="alignment" />);
  const drift = renderToStaticMarkup(<Instructor progress={.4} angle="feet" variant="knee-drift" overlay="alignment" />);
  for (const x of [208, 272]) {
    assert.ok(standard.includes(`<circle cx="${x}"`));
  }
  for (const x of [228, 252]) {
    assert.ok(drift.includes(`<circle cx="${x}"`));
  }
  const feet = (markup: string) => Array.from(markup.matchAll(/<path d="M([^"]+) h18 l3 12 q-12 10 -24 0Z"/g), ([, position]) => position);
  assert.equal(feet(standard).length, 2);
  assert.deepEqual(feet(standard), feet(drift));

  // Verify camera framing (no viewBox clipping) and meaningful mistake comparison separation across all 22 modules.
  for (const ex of exercises) {
    if (ex.kind !== 'catalogue') continue;
    for (const angle of ex.instruction.angles) {
      for (const t of [0, 0.16, 0.25, 0.5, 0.75, 1]) {
        const markup = renderToStaticMarkup(
          <ExerciseFigure id={ex.movement} label={ex.instruction.conventionalName} progress={t} angle={angle.id as View} variant="standard" overlay="contacts" />,
        );
        for (const [x, y] of extractRenderedPoints(markup)) {
          assert.ok(x >= 0 && x <= 480, `Horizontal clipping on ${ex.number} (${angle.id} @ ${t}): x=${x}`);
          assert.ok(y >= 4 && y <= 266, `Vertical clipping on ${ex.number} (${angle.id} @ ${t}): y=${y}`);
        }
      }
    }

    const mistake = ex.instruction.examples.find(e => e.id === 'mistake');
    assert.ok(mistake?.comparison, `Missing mistake comparison on ${ex.number}`);
    const t = mistake.comparison.time / ex.instruction.duration;
    const angle = mistake.comparison.angle;
    const stdMarkup = renderToStaticMarkup(
      <ExerciseFigure id={ex.movement} label={ex.instruction.conventionalName} progress={t} angle={angle} variant="standard" overlay="alignment" />,
    );
    const misMarkup = renderToStaticMarkup(
      <ExerciseFigure id={ex.movement} label={ex.instruction.conventionalName} progress={t} angle={angle} variant="mistake" overlay="alignment" />,
    );
    assert.notEqual(stdMarkup, misMarkup, `Identical mistake SVG on ${ex.number}`);
    const shift = maxPointShift(stdMarkup, misMarkup);
    assert.ok(shift >= 4, `Mistake comparison visually indistinguishable (${shift.toFixed(1)}px) on ${ex.number} in ${angle} view`);

    // Verify trunk-lean comparisons actually separate the trunk/chest in the displayed view (not just limbs).
    if ([2, 6, 7, 8, 15, 16, 17, 19].includes(ex.id)) {
      const torsoA = parsePathPoints(stdMarkup.match(/class="[^"]*overlay[^"]*"><path d="([^"]+)"/)?.[1] ?? '');
      const torsoB = parsePathPoints(misMarkup.match(/class="[^"]*overlay[^"]*"><path d="([^"]+)"/)?.[1] ?? '');
      const chestA = torsoA.at(-1)!;
      const chestB = torsoB.at(-1)!;
      const chestShift = Math.hypot(chestA[0] - chestB[0], chestA[1] - chestB[1]);
      assert.ok(chestShift >= 8, `Trunk compensation invisible (${chestShift.toFixed(1)}px) on ${ex.number} in ${angle} view`);
    }
  }

  // Verify rendered floor/mat/wall/rail surface contacts and clearances across affected exercises.
  for (let id = 1; id <= 21; id++) {
    const restSide = renderToStaticMarkup(
      <ExerciseFigure id={id as Parameters<typeof ExerciseFigure>[0]['id']} label={`Ex ${id}`} progress={0} angle="side" variant="standard" />,
    );
    assert.ok(restSide.includes('M0 226H480V270H0Z'), `Missing floor at y=226 on Ex ${id}`);
    const segs = extractSegments(restSide);
    const lowestFootY = Math.max(...[segs[2][1][1], segs[8][1][1]].map(y => y + 4));
    assert.ok(lowestFootY >= 224.5 && lowestFootY <= 228.5, `Rendered foot gap/penetration on Ex ${id}: bottom=${lowestFootY.toFixed(1)}`);

    if ([1, 9, 13, 14, 21].includes(id)) {
      const ellipses = extractEllipses(restSide);
      const isSupine = id === 1 || id === 13;
      const contactSurfaceBottom = isSupine
        ? ellipses[0].cy + ellipses[0].ry
        : ellipses[1].cy + ellipses[1].ry;
      assert.ok(
        contactSurfaceBottom >= 225.5 && contactSurfaceBottom <= 227.0,
        `Head/forehead mat contact discrepancy on Ex ${id}: bottom=${contactSurfaceBottom.toFixed(2)}`,
      );
      for (const m of restSide.matchAll(/<circle[^>]*cx="([\d.-]+)"[^>]*cy="([\d.-]+)"[^>]*r="([\d.-]+)"/g)) {
        const cx = Number(m[1]), cy = Number(m[2]), r = Number(m[3]);
        if (cx === 395 && cy === 55) continue;
        assert.ok(cy + r <= 226.5, `Head/bun penetrates mat on Ex ${id}: bottom=${(cy + r).toFixed(2)}`);
      }
      const handBottom = Math.max(segs[4][1][1], segs[10][1][1]) + 3.3;
      assert.ok(handBottom >= 224.5 && handBottom <= 228.5, `Resting hand gap on Ex ${id}: bottom=${handBottom.toFixed(1)}`);
      if ([9, 14, 21].includes(id)) {
        const minX = Math.min(...segs.flatMap(([a, b]) => [a[0], b[0]]));
        const maxX = Math.max(...segs.flatMap(([a, b]) => [a[0], b[0]]));
        assert.ok(minX >= 10 && maxX <= 462, `Prone limbs exceed rendered side mat on Ex ${id}: x=[${minX.toFixed(1)}, ${maxX.toFixed(1)}]`);
      }
    }
    if ([10, 11, 12, 20].includes(id)) {
      const handBottom = Math.max(segs[4][1][1], segs[10][1][1]) + 3.3;
      assert.ok(handBottom >= 224.5 && handBottom <= 228.5, `Quadruped hand gap on Ex ${id}: bottom=${handBottom.toFixed(1)}`);
    }
  }

  for (const id of [7, 8] as const) {
    for (const variant of ['standard', 'mistake', 'partial'] as const) {
      for (let frame = 0; frame <= 100; frame++) {
        const t = frame / 100;
        const sideWall = renderToStaticMarkup(
          <ExerciseFigure id={id} label={`Ex ${id}`} progress={t} angle="side" variant={variant} />,
        );
        const wall = sideWall.match(/<path d="M([\d.]+) 226\.00L[^"]+" stroke="#718b80" stroke-width="([\d.]+)"/);
        assert.ok(wall, `Missing side-view wall on Ex ${id}`);
        const wallFace = Number(wall[1]) - Number(wall[2]) / 2;
        const segs = extractSegments(sideWall);
        const forearms = [segs[4], segs[10]];
        const elbows = forearms.map(([elbow]) => elbow[0] + 5);
        const hands = forearms.map(([, hand]) => hand[0] + 3.3);
        const context = `Ex ${id} (${variant} @ ${t})`;
        for (const edge of [...elbows, ...hands]) {
          assert.ok(edge <= wallFace + .12, `Rendered forearm or hand penetrates wall on ${context}: ${edge.toFixed(2)} > ${wallFace.toFixed(2)}`);
        }
        if (id === 8) {
          for (const edge of [...elbows, ...hands]) {
            assert.ok(Math.abs(edge - wallFace) <= .12, `Forearm or hand misses wall on ${context}`);
          }
        } else {
          const workingHand = t <= .4 || t === 1 ? hands[0] : t >= .6 && t <= .85 ? hands[1] : undefined;
          if (workingHand !== undefined) {
            assert.ok(Math.abs(workingHand - wallFace) <= .12, `Working hand misses wall on ${context}`);
          }
        }
      }
    }
    const frontWall = renderToStaticMarkup(
      <ExerciseFigure id={id} label={`Ex ${id}`} progress={0} angle="front" variant="standard" />,
    );
    assert.match(frontWall, /<path d="M151\.50 230\.08L[^"]+L328\.50 230\.08" stroke="#718b80"/);
  }

  // Ex 16 front-view draw order must paint the forward-crossing working shoe/leg in front of the standing shin on both sides.
  for (const [t, expectedStandingX] of [[0.15, 228.2], [0.65, 251.8]] as const) {
    const front16 = renderToStaticMarkup(
      <ExerciseFigure id={16} label="Ex 16" progress={t} angle="front" variant="standard" />,
    );
    const segs = extractSegments(front16);
    const firstLegAnkleX = segs[2][0][0];
    const secondLegAnkleX = segs[8][0][0];
    assert.ok(
      Math.abs(firstLegAnkleX - expectedStandingX) < 1 && Math.abs(secondLegAnkleX - expectedStandingX) > 3,
      `Ex 16 standing shin overlaps working shoe draw order at t=${t}`,
    );
  }

  for (const id of [16, 17] as const) {
    for (const variant of ['standard', 'mistake', 'partial'] as const) {
      for (let i = 0; i <= 20; i++) {
        const frontMarkup = renderToStaticMarkup(
          <ExerciseFigure id={id} label={`Ex ${id}`} progress={i / 20} angle="front" variant={variant} />,
        );
        const railD = frontMarkup.match(/stroke="#658078"[^>]*><path d="([^"]+)"/)?.[1] ?? '';
        const railPts = parsePathPoints(railD);
        assert.equal(railPts.length, 3, `Missing rendered rail on Ex ${id}`);
        const railSegs: Array<[[number, number], [number, number]]> = [[railPts[0], railPts[1]], [railPts[1], railPts[2]]];
        const segs = extractSegments(frontMarkup);
        const legSegs = [segs[0], segs[1], segs[2], segs[6], segs[7], segs[8]];
        for (const [a, b] of legSegs) for (const [c, d] of railSegs) {
          assert.ok(segDist2D(a, b, c, d) >= 10, `Rendered 2D rail collision on Ex ${id} (${variant} @ ${i / 20})`);
        }
      }
    }
  }

  console.log('SVG regression passed: bridge invariants plus all 21 catalogue modules verified for framing, contacts, collisions, and comparison separation.');
}
