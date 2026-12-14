import { cameraLimits } from './view.ts';

type Adjust = (yaw: number, pitch: number, scale: number) => void;

function touchPair(touches: TouchList) {
  const [a, b] = Array.from(touches).sort((first, second) => first.identifier - second.identifier);
  return {
    first: a.identifier, second: b.identifier,
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
  };
}

export function attachCameraGestures(canvas: HTMLCanvasElement, adjust: Adjust, reset: () => void, zoom: () => number) {
  let mouse: number | undefined;
  let pair: ReturnType<typeof touchPair> | undefined;

  function pointerDown(event: PointerEvent) {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    mouse = event.pointerId;
    canvas.setPointerCapture(mouse);
  }

  function pointerMove(event: PointerEvent) {
    if (mouse === event.pointerId) adjust(-event.movementX * .45, event.movementY * .36, 1);
  }

  function pointerEnd(event: PointerEvent) {
    if (mouse === event.pointerId) mouse = undefined;
  }

  function rebaseTouches(event: TouchEvent) {
    pair = event.targetTouches.length === 2 ? touchPair(event.targetTouches) : undefined;
  }

  function touchStart(event: TouchEvent) {
    rebaseTouches(event);
    if (pair && event.cancelable) event.preventDefault();
  }

  function touchMove(event: TouchEvent) {
    if (event.targetTouches.length !== 2 || !event.cancelable) {
      pair = undefined;
      return;
    }
    event.preventDefault();
    const next = touchPair(event.targetTouches);
    if (pair && pair.first === next.first && pair.second === next.second && pair.distance > 0) {
      adjust(-(next.x - pair.x) * .55, (next.y - pair.y) * .45, next.distance / pair.distance);
    }
    pair = next;
  }

  function wheel(event: WheelEvent) {
    // Leave browser zoom shortcuts available.
    if (event.ctrlKey || event.metaKey) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const scale = Math.exp(-event.deltaY * unit * .002);
    const current = zoom();
    // At a zoom limit the wheel scrolls the page.
    if (Math.max(cameraLimits.minZoom, Math.min(cameraLimits.maxZoom, current * scale)) === current) return;
    event.preventDefault();
    adjust(0, 0, scale);
  }

  function keyboard(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case 'ArrowLeft': adjust(-10, 0, 1); break;
      case 'ArrowRight': adjust(10, 0, 1); break;
      case 'ArrowUp': adjust(0, 7, 1); break;
      case 'ArrowDown': adjust(0, -7, 1); break;
      case '+':
      case '=': adjust(0, 0, 1.12); break;
      case '-': adjust(0, 0, 1 / 1.12); break;
      case 'Home': reset(); break;
      default: return;
    }
    event.preventDefault();
  }

  const controller = new AbortController();
  const { signal } = controller;
  canvas.addEventListener('pointerdown', pointerDown, { signal });
  canvas.addEventListener('pointermove', pointerMove, { signal });
  canvas.addEventListener('lostpointercapture', pointerEnd, { signal });
  canvas.addEventListener('touchstart', touchStart, { signal, passive: false });
  canvas.addEventListener('touchmove', touchMove, { signal, passive: false });
  canvas.addEventListener('touchend', rebaseTouches, { signal, passive: true });
  canvas.addEventListener('touchcancel', rebaseTouches, { signal, passive: true });
  canvas.addEventListener('wheel', wheel, { signal, passive: false });
  canvas.addEventListener('keydown', keyboard, { signal });
  return () => {
    controller.abort();
    if (mouse !== undefined && canvas.hasPointerCapture(mouse)) canvas.releasePointerCapture(mouse);
  };
}
