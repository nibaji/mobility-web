import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Instructor } from '../src/bridge/Instructor';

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
  console.log('SVG regression passed: 33 side poses with fixed 105/100-unit limbs and planted feet, plus matched foot-end comparisons.');
}
