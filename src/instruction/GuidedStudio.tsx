import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Icon } from '../Icon';
import { PlaybackEngine } from '../playback/engine';
import { adjustCamera, presetView } from '../three/view';
import type { ViewPreset } from '../three/view';
import type { Overlay } from './definition';
import { activeStep } from './guided-definition';
import type { GuidedInstruction } from './guided-definition';
import { GuidedViewport } from './GuidedViewport';
import type { ViewportLoader } from './GuidedViewport';
import styles from './guided.module.css';

const reducedMotion = '(prefers-reduced-motion: reduce)';
const speeds = [.5, .75, 1, 1.25];
const guideLabels = { contacts: 'Contacts', alignment: 'Alignment', effort: 'Effort' } satisfies Record<Overlay, string>;

function Progress({ engine, instruction }: { engine: PlaybackEngine; instruction: GuidedInstruction }) {
  const progress = useSyncExternalStore(engine.subscribe, () => engine.read().progress);
  const seconds = (progress * instruction.duration / 1000).toFixed(1);

  function seek(event: ChangeEvent<HTMLInputElement>) {
    engine.seek(event.currentTarget.valueAsNumber / instruction.duration);
  }

  return <div className={styles.progress}>
    <label htmlFor="guided-progress">Movement progress</label>
    <span aria-hidden="true">{seconds} / {instruction.duration / 1000} s</span>
    <input id="guided-progress" type="range" value={Math.round(progress * instruction.duration)}
      min={0} max={instruction.duration} step={10} aria-valuetext={`${seconds} seconds of ${instruction.duration / 1000}`}
      onChange={seek} />
  </div>;
}

function DemoControls({ engine, duration, ready }: { engine: PlaybackEngine; duration: number; ready: boolean }) {
  const playing = useSyncExternalStore(engine.subscribe, () => engine.read().status === 'playing');
  const speed = useSyncExternalStore(engine.subscribe, () => engine.read().speed);

  function selectSpeed(event: ChangeEvent<HTMLSelectElement>) {
    engine.setSpeed(Number(event.currentTarget.value));
  }

  return <div className={styles.demo}>
    <button type="button" className={styles.play} aria-label={playing ? 'Pause' : 'Play demo'}
      onClick={playing ? engine.pause : engine.playLoop} disabled={!ready}>
      <Icon name={playing ? 'pause' : 'play'} />
    </button>
    <label>Speed <select value={speed} onChange={selectSpeed}>
      {speeds.map((value) => <option key={value} value={value}>{value}×</option>)}
    </select></label>
    <small>{Number((duration / (speed * 1000)).toFixed(1))} s per rep</small>
  </div>;
}

function OrbitHandle({ adjust }: { adjust: (yaw: number, pitch: number, scale: number) => void }) {
  const drag = useRef<{ id: number; x: number; y: number }>();

  useEffect(() => {
    function move(event: PointerEvent) {
      const active = drag.current;
      if (!active || active.id !== event.pointerId) return;
      adjust(-(event.clientX - active.x) * .55, (event.clientY - active.y) * .45, 1);
      drag.current = { id: active.id, x: event.clientX, y: event.clientY };
    }
    function end(event: PointerEvent) {
      if (drag.current?.id === event.pointerId) drag.current = undefined;
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [adjust]);

  function start(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* The pointer already ended. */ }
  }

  return <button type="button" className={styles.orbit} tabIndex={-1} aria-label="Drag to rotate the 3D view" onPointerDown={start}>
    <Icon name="orbit" />
    <span>3D</span>
  </button>;
}

function StepPanel({ engine, instruction, animate }: { engine: PlaybackEngine; instruction: GuidedInstruction; animate: boolean }) {
  function currentStep() {
    const { progress, target } = engine.read();
    return activeStep(instruction, target ?? progress);
  }
  const index = useSyncExternalStore(engine.subscribe, currentStep);
  const step = instruction.steps[index];

  function move(direction: number) {
    const destination = instruction.steps[currentStep() + direction];
    if (!destination) return;
    const progress = destination.pose / instruction.duration;
    if (!animate || matchMedia(reducedMotion).matches) engine.seek(progress);
    else engine.transitionTo(progress);
  }

  function previous() { move(-1); }
  function next() { move(1); }

  return <section className={styles.step} aria-label="Exercise instructions">
    <div className={styles.stepNavigation}>
      <button type="button" onClick={previous} disabled={index === 0} aria-label="Previous step"><Icon name="left" /></button>
      <span>Step {index + 1} of {instruction.steps.length}</span>
      <button type="button" onClick={next} disabled={index === instruction.steps.length - 1} aria-label="Next step"><Icon name="right" /></button>
    </div>
    <div className={styles.cues} aria-live="polite" aria-atomic="true">
      <h2>{step.label}</h2>
      <ul>{step.cues.map((cue) => <li key={cue}>{cue}</li>)}</ul>
    </div>
  </section>;
}

function ExerciseDetails({ instruction }: { instruction: GuidedInstruction }) {
  return <div className={styles.details}>
    <p>{instruction.purpose}</p>
    <details><summary>Position and alignment</summary>
      {instruction.details.slice(0, 2).map(({ label, text }) => <div key={label}><strong>{label}</strong><p>{text}</p></div>)}
    </details>
    <details><summary>Effort, breathing and troubleshooting</summary>
      {instruction.details.slice(2).map(({ label, text }) => <div key={label}><strong>{label}</strong><p>{text}</p></div>)}
    </details>
    <details><summary>Equipment, suggested repetitions and sources</summary>
      <p>{instruction.equipment}</p><p>{instruction.dosage}</p><p>{instruction.safety}</p>
      <p>Instructional demo · {instruction.reviewStatus}</p>
      {instruction.references.length > 0
        ? <ul>{instruction.references.map(({ title, url }) => <li key={url}><a href={url}>{title}</a></li>)}</ul>
        : <p>No external written reference is currently linked. This demonstration remains provisional pending specialist review.</p>}
    </details>
  </div>;
}

export function GuidedStudio({ instruction, presets, guides, load }: {
  instruction: GuidedInstruction;
  presets: readonly [ViewPreset, ...ViewPreset[]];
  guides: readonly Overlay[];
  load: ViewportLoader;
}) {
  const [engine] = useState(() => new PlaybackEngine(instruction.duration));
  const [camera, setCamera] = useState(() => ({ preset: presets[0].id, view: presetView(presets[0]) }));
  const [guide, setGuide] = useState<Overlay>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'webgl-error' | 'load-error'>('loading');

  useEffect(() => {
    const motion = matchMedia(reducedMotion);
    function pauseIfHidden() { if (document.hidden) engine.pause(); }
    function pauseIfReduced() { if (motion.matches) engine.pause(); }
    document.addEventListener('visibilitychange', pauseIfHidden);
    motion.addEventListener('change', pauseIfReduced);
    return () => {
      document.removeEventListener('visibilitychange', pauseIfHidden);
      motion.removeEventListener('change', pauseIfReduced);
      engine.dispose();
    };
  }, [engine]);

  function selectPreset(event: ChangeEvent<HTMLSelectElement>) {
    const selected = presets.find(({ id }) => id === event.currentTarget.value);
    if (selected) setCamera({ preset: selected.id, view: presetView(selected) });
  }

  const reset = useCallback(() => {
    setCamera({ preset: presets[0].id, view: presetView(presets[0]) });
  }, [presets]);

  const adjust = useCallback((yaw: number, pitch: number, scale: number) => {
    setCamera(({ view }) => ({ preset: 'custom', view: adjustCamera(view, yaw, pitch, scale) }));
  }, []);

  const onReady = useCallback(() => setStatus('ready'), []);
  const onFailure = useCallback((module: boolean) => {
    engine.pause();
    setStatus(module ? 'load-error' : 'webgl-error');
  }, [engine]);

  function retry() {
    if (status === 'load-error') window.location.reload();
    else setStatus('loading');
  }

  function selectGuide(event: ChangeEvent<HTMLInputElement>) {
    setGuide(guides.find((overlay) => overlay === event.currentTarget.value));
  }

  const failed = status === 'webgl-error' || status === 'load-error';

  return <div className={styles.layout}>
    <div className={styles.visual}>
      <div className={styles.frame}>
        {!failed && <GuidedViewport engine={engine} title={instruction.conventionalName} view={camera.view} guide={guide}
          load={load} adjust={adjust} reset={reset} onReady={onReady} onFailure={onFailure} />}
        {status === 'ready' && <OrbitHandle adjust={adjust} />}
        {status === 'loading' && <p className={styles.notice} role="status">Loading 3D demonstration…</p>}
        {failed && <div className={styles.notice}>
          <p role="status">{status === 'load-error'
            ? 'The 3D demonstration could not load. Try again with a connection.'
            : '3D is unavailable. You can still follow the written steps.'}</p>
          <button type="button" onClick={retry}>Retry 3D</button>
        </div>}
      </div>
      <div className={styles.toolbar}>
        <div className={styles.camera}>
          <label>View <select value={camera.preset} onChange={selectPreset} disabled={status !== 'ready'}>
            {presets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            {camera.preset === 'custom' && <option value="custom" disabled>Custom view</option>}
          </select></label>
          <button type="button" onClick={reset} disabled={status !== 'ready'}>Reset view</button>
        </div>
        <fieldset className={styles.guides} disabled={status !== 'ready'}>
          <legend>Guides</legend>
          <div>
            <label><input type="radio" name="guides" value="" checked={!guide} onChange={selectGuide} /><span>Off</span></label>
            {guides.map((id) => <label key={id}>
              <input type="radio" name="guides" value={id} checked={guide === id} onChange={selectGuide} /><span>{guideLabels[id]}</span>
            </label>)}
          </div>
        </fieldset>
      </div>
      <p id="camera-help" className={styles.help}>
        Drag with a mouse, or hold 3D and move one finger. Two fingers also rotate. Scroll or pinch to zoom.
        <span> With the view focused, use arrow keys to rotate, plus or minus to zoom, and Home to reset.</span>
      </p>
    </div>
    <div className={styles.instruction}>
      <DemoControls engine={engine} duration={instruction.duration} ready={status === 'ready'} />
      <Progress engine={engine} instruction={instruction} />
      <StepPanel engine={engine} instruction={instruction} animate={status === 'ready'} />
    </div>
    <ExerciseDetails instruction={instruction} />
  </div>;
}
