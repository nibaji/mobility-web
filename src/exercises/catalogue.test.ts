import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exercises } from '../catalogue.ts';
import { catSpine, quadruped } from './quadruped.ts';
import { distance, lengths } from './rig.ts';
import { exercisePose } from './movement.ts';
import { exerciseHref, routeFromHash } from '../navigation.ts';
import type { MovementId } from './movement.ts';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual-expected) < 1e-7,`Expected ${expected}, got ${actual}`);
}

test('all 22 chart entries have a consistent definition, safety cue and evidence', () => {
  assert.deepEqual(exercises.map(e => e.id),Array.from({length:22},(_,i) => i+1));
  assert.deepEqual(exercises.filter(e => e.interpretation === 'needs confirmation').map(e => e.id),[1,6,7,8,13,17,20,21]);
  assert.deepEqual(exercises.filter(e => e.availability === 'static').map(e => e.id),[10,14]);
  for (const { instruction: item, id } of exercises) {
    assert.ok(item.steps.length >= 3 && item.safety && item.references.length > 0,`Module ${id}`);
    assert.ok(item.steps.every(step => step.cues.length <= 3 && step.cues.length > 0));
    assert.ok(item.steps.every(step => step.from >= 0 && step.to <= item.duration && step.pose <= item.duration));
    assert.ok(item.checkpoints.every((point,index) => point.time >= 0 && point.time <= item.duration
      && (index === 0 || point.time > item.checkpoints[index-1].time)),`Checkpoint order ${id}`);
    assert.ok(item.angles.some(angle => angle.id === item.defaultAngle));
    assert.equal(item.reviewStatus,'provisional');
  }
});

test('route serialization preserves chart identities and legacy bridge links', () => {
  for (const {id} of exercises) for (const mode of ['Learn','Inspect'] as const) {
    assert.deepEqual(routeFromHash(exerciseHref(id,mode)),{id,mode});
  }
  assert.deepEqual(routeFromHash('#learn'),{id:22,mode:'Learn'});
  assert.deepEqual(routeFromHash('#inspect'),{id:22,mode:'Inspect'});
  for (const invalid of ['#exercise/0/learn','#exercise/23/inspect','#exercise/10/other','#library']) {
    assert.equal(routeFromHash(invalid),undefined);
  }
});

test('all new SVG geometry preserves limb lengths in intermediate poses and variants', () => {
  for (let id = 1; id <= 21; id++) {
    for (const variant of ['standard','mistake','partial'] as const) {
      for (let frame = 0; frame <= 24; frame++) {
        const pose = exercisePose(id as MovementId,frame/24,variant);
        for (const half of pose.halves) {
          near(distance(half.arm[0],half.arm[1]),lengths.upper);
          near(distance(half.arm[1],half.arm[2]),lengths.fore);
          near(distance(half.leg[0],half.leg[1]),lengths.thigh);
          near(distance(half.leg[1],half.leg[2]),lengths.shin);
        }
      }
    }
  }
});

test('rounding and arching preserve the Cat and Camel spine length and support locations', () => {
  const start = quadruped(12,0,'standard');
  for (let frame = 0; frame <= 40; frame++) {
    const pose = quadruped(12,frame/40,'standard');
    for (let i = 1; i < pose.spine.length; i++) near(distance(pose.spine[i-1],pose.spine[i]),lengths.trunk/8);
    for (const [index,half] of pose.halves.entries()) {
      near(distance(half.arm[2],start.halves[index].arm[2]),0);
      near(distance(half.leg[1],start.halves[index].leg[1]),0);
      assert.ok(distance(half.arm[0],half.arm[2]) > 48, "Supporting arms stay nearly straight");
    }
  }
  assert.ok(catSpine(.9)[4][1] > catSpine(0)[4][1]);
  assert.ok(catSpine(-.9)[4][1] < catSpine(0)[4][1]);
});

test('supported and stationary contact geometry stays consistent through each sampled motion', () => {
  for (let frame = 0; frame <= 40; frame++) {
    const t = frame/40;
    const single = exercisePose(7,t,'standard');
    for (const contact of single.contacts) if (contact[1] > 6) near(contact[2],22);
    const wall = exercisePose(8,t,'standard');
    for (const half of wall.halves) { near(half.arm[1][2],22); near(half.arm[2][2],22); }
    for (const id of [15,16,17,19] as const) {
      const pose = exercisePose(id,t,'standard');
      near(distance(pose.halves[0].arm[2],[-33,106,21]),0);
    }
    const ankle = exercisePose(18,t,'standard');
    for (const [i,side] of ankle.halves.entries()) {
      near(distance(side.leg[2],exercisePose(18,0,'standard').halves[i].leg[2]),0);
    }
  }
});
