import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachCameraGestures } from './camera-gestures.ts';
import { cameraLimits } from './view.ts';

test('the wheel is consumed only while it can change the zoom', () => {
  const canvas = new EventTarget() as unknown as HTMLCanvasElement;
  const scales: number[] = [];
  let zoom = 1;
  const detach = attachCameraGestures(canvas, (_yaw, _pitch, scale) => scales.push(scale), () => {}, () => zoom);
  function wheel(deltaY: number) {
    const event = Object.assign(new Event('wheel', { cancelable: true }), { deltaY, deltaMode: 0, ctrlKey: false, metaKey: false });
    canvas.dispatchEvent(event);
    return event.defaultPrevented;
  }

  assert.equal(wheel(100), true);
  assert.equal(wheel(0), false);
  zoom = cameraLimits.minZoom;
  assert.equal(wheel(100), false, 'page scrolls at the far limit');
  assert.equal(wheel(-100), true);
  zoom = cameraLimits.maxZoom;
  assert.equal(wheel(-100), false, 'page scrolls at the near limit');
  assert.equal(wheel(100), true);
  assert.equal(scales.length, 3);
  detach();
});
