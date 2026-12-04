import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ComponentType, KeyboardEvent, ReactNode } from 'react';
import { Icon } from '../Icon';
import { PlaybackEngine } from '../playback/engine';
import { phaseAt } from './definition';
import type { Instruction, Overlay, RenderInstruction } from './definition';
import { VoiceGuide } from './voice';
import styles from './studio.module.css';

export type Mode = 'Learn' | 'Inspect';
type StudioProps<A extends string, V extends string> = {
  instruction: Instruction<A, V>;
  renderer: ComponentType<RenderInstruction<A, V>>;
  inspectOptions?: ReactNode;
  onInspectViewChange?: () => void;
};
type PanelProps<A extends string, V extends string> = StudioProps<A, V> & {
  engine: PlaybackEngine;
  reduced: boolean;
};

function Stage<A extends string, V extends string>({ engine, renderer: Renderer, angle, variant, overlay, label, angleLabel }: {
  engine: PlaybackEngine; renderer: ComponentType<RenderInstruction<A, V>>;
  angle: A; variant: V; overlay?: Overlay; label?: string; angleLabel: string;
}) {
  const progress = useSyncExternalStore(engine.subscribe, () => engine.read().progress);
  return <div className={styles.stage}>
    <div className={styles.stageHeader}><span>{label ?? 'Maya'}</span><span>{angleLabel}</span></div>
    <div className={styles.scene}><Renderer progress={progress} angle={angle} variant={variant} overlay={overlay} /></div>
  </div>;
}

function SpeedControl({ engine, duration }: { engine: PlaybackEngine; duration: number }) {
  const speed = useSyncExternalStore(engine.subscribe, () => engine.read().speed);
  return <div className={styles.speedGroup}>
    <label>Speed <select value={speed} onChange={(event) => engine.setSpeed(Number(event.target.value))}>
      {[.5, .75, 1, 1.25].map((value) => <option key={value} value={value}>{value}×</option>)}
    </select></label>
    <small>{Number((duration / speed / 1000).toFixed(1))} s</small>
  </div>;
}

function PlaybackButton({ engine, play, label = 'Play', disabled = false }: {
  engine: PlaybackEngine; play: () => void; label?: string; disabled?: boolean;
}) {
  const status = useSyncExternalStore(engine.subscribe, () => engine.read().status);
  const playing = status === 'playing';
  return <button type="button" className={styles.primary} disabled={disabled}
    onClick={playing ? engine.pause : play}>
    <Icon name={playing ? 'pause' : 'play'} />{playing ? 'Pause' : status === 'paused' ? 'Resume' : label}
  </button>;
}

function Navigation({ children, previous, next, canGoBack, canGoNext, kind }: {
  children: ReactNode; previous: () => void; next: () => void; canGoBack: boolean; canGoNext: boolean; kind: string;
}) {
  return <div className={styles.checkpoints}>
    <button type="button" aria-label={`Previous ${kind}`} disabled={!canGoBack} onClick={previous}><Icon name="left" /></button>
    {children}
    <button type="button" aria-label={`Next ${kind}`} disabled={!canGoNext} onClick={next}><Icon name="right" /></button>
  </div>;
}

function DemoCue<A extends string, V extends string>({ instruction, engine }: { instruction: Instruction<A, V>; engine: PlaybackEngine }) {
  const phase = useSyncExternalStore(engine.subscribe, () => phaseAt(instruction.phases, engine.read().progress * instruction.duration));
  return <div className={styles.cue} data-cue="demo"><strong>{phase.label}</strong><p>{phase.cue}</p></div>;
}

function Learn<A extends string, V extends string>({ instruction, engine, renderer, reduced, openInspect }: PanelProps<A, V> & { openInspect: () => void }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [demo, setDemo] = useState(false);
  const [smaller, setSmaller] = useState(false);
  const [loop, setLoop] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [voice] = useState(() => new VoiceGuide(() => {
    setVoiceEnabled(false);
    setVoiceError(true);
  }));
  const { steps, duration, defaultAngle, defaultVariant, modification } = instruction;
  const staticReason = instruction.rendererCapabilities.staticReason;
  const step = steps[stepIndex];

  useEffect(() => {
    function cancelWhenHidden() {
      if (document.hidden) voice.stop();
    }
    document.addEventListener('visibilitychange', cancelWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', cancelWhenHidden);
      voice.stop();
    };
  }, [voice]);

  useEffect(() => {
    if (!voiceEnabled) return;
    let lastPhase: (typeof instruction.phases)[number] | undefined;
    return engine.subscribe((snapshot) => {
      if (snapshot.status !== 'playing') {
        if (snapshot.status === 'paused' || demo) voice.stop();
        lastPhase = undefined;
        return;
      }
      if (!demo) return;
      const phase = phaseAt(instruction.phases, snapshot.progress * duration);
      if (lastPhase === phase) return;
      lastPhase = phase;
      if (phase.spoken) voice.speak(phase.spoken, { replace: false });
    });
  }, [demo, duration, engine, instruction.phases, voice, voiceEnabled]);

  function selectStep(index: number) {
    const next = steps[index];
    engine.seek(next.pose / duration);
    setStepIndex(index);
    if (voiceEnabled) voice.speak(next.spoken);
  }

  function selectFormat(nextDemo: boolean) {
    if (nextDemo === demo) return;
    voice.stop();
    engine.seek(nextDemo ? 0 : step.pose / duration);
    setDemo(nextDemo);
  }

  function play() {
    const stepCue = step.playSpoken ?? step.spoken;
    if (engine.read().status === 'paused') {
      if (!demo && voiceEnabled && stepCue) voice.speak(stepCue);
      engine.start();
    } else if (demo) {
      engine.start({ loop });
    } else if (step.to > step.from) {
      if (voiceEnabled && stepCue) voice.speak(stepCue);
      engine.start({ from: step.from / duration, to: step.to / duration });
    }
  }

  function showStepByStep() {
    selectFormat(false);
  }

  function showFullDemo() {
    selectFormat(true);
  }

  function previousStep() {
    selectStep(stepIndex - 1);
  }

  function nextStep() {
    selectStep(stepIndex + 1);
  }

  function toggleVoice() {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    setVoiceError(false);
    if (!next) voice.stop();
    else if (!demo) voice.speak(step.spoken);
  }

  return <>
    <div className={styles.learnGrid}>
      <div className={styles.visual}>
        <Stage engine={engine} renderer={renderer} angle={defaultAngle}
          angleLabel={instruction.angles[0].label} variant={smaller ? modification.id : defaultVariant}
          overlay={demo ? undefined : step.highlight && instruction.rendererCapabilities.overlays.includes(step.highlight) ? step.highlight : undefined} />
      </div>
      <div className={styles.instructions}>
        {!staticReason && <div className={styles.format} aria-label="Demo format" role="group">
          <button type="button" aria-pressed={!demo} onClick={showStepByStep}>Step by step</button>
          <button type="button" aria-pressed={demo} onClick={showFullDemo}>Full demo</button>
        </div>}
        {demo ? <DemoCue instruction={instruction} engine={engine} /> : <div className={styles.cue} data-cue="step">
          <h2>{step.label}</h2>
          <ul>{step.cues.map((cue, index) => <li key={`${index}-${cue}`}>{cue}</li>)}</ul>
        </div>}
        {!demo && <Navigation kind="step" previous={previousStep} next={nextStep}
          canGoBack={stepIndex > 0} canGoNext={stepIndex < steps.length - 1}>Step {stepIndex + 1} of {steps.length}</Navigation>}
        <div className={styles.stageActions}>
          {!staticReason && <>
            <PlaybackButton engine={engine} play={play} label={demo ? 'Play demo' : 'Play step'} disabled={!demo && step.to === step.from} />
            <SpeedControl engine={engine} duration={demo || step.to === step.from ? duration : step.to - step.from} />
          </>}
          <button type="button" className={styles.voice} onClick={toggleVoice} disabled={!voice.available} aria-pressed={voiceEnabled}>
            <Icon name={voiceEnabled ? 'audio' : 'muted'} />Voice
          </button>
        </div>
        <div className={styles.inspectOptions}>
          <label className={styles.checkbox}><input type="checkbox" checked={smaller} onChange={(event) => setSmaller(event.target.checked)} /> {modification.label}</label>
          {demo && <label className={styles.checkbox}><input type="checkbox" checked={loop} onChange={(event) => {
            setLoop(event.target.checked);
            engine.setLoop(event.target.checked);
          }} /> Loop demo</label>}
        </div>
        {staticReason && <p className={styles.note}>{staticReason}</p>}
        {voiceError && <p className={styles.note}>Speech could not play. Follow the written cues above.</p>}
        {!voice.available && <p className={styles.note}>Voice is unavailable in this browser.</p>}
        {reduced && <p className={styles.note}>Static poses are shown until you choose Play.</p>}
        {smaller && <p className={styles.note}>{modification.cue}</p>}
      </div>
    </div>
    <div className={styles.details}>
      <p>{instruction.purpose}</p>
      <details><summary>Position and alignment</summary>
        {instruction.details.slice(0, 2).map(({ label, text }) => <div key={label}><strong>{label}</strong><p>{text}</p></div>)}
      </details>
      <details><summary>Effort, breathing and troubleshooting</summary>
        {instruction.details.slice(2).map(({ label, text }) => <div key={label}><strong>{label}</strong><p>{text}</p></div>)}
        <button type="button" className={styles.textButton} onClick={openInspect}>Inspect the movement <Icon name="right" /></button>
      </details>
      <details><summary>Equipment, suggested repetitions and sources</summary>
        <p>{instruction.equipment}</p><p>{instruction.dosage}</p><p>{instruction.safety}</p>
        <p>Instructional demo · {instruction.reviewStatus}</p>
        {instruction.references.length > 0
          ? <ul>{instruction.references.map(({ title, url }, index) => <li key={`${index}-${url}`}><a href={url}>{title}</a></li>)}</ul>
          : <p>No external written reference is currently linked while this provisional preparation awaits specialist review.</p>}
      </details>
    </div>
  </>;
}

function Scrubber<A extends string, V extends string>({ engine, instruction }: { engine: PlaybackEngine; instruction: Instruction<A, V> }) {
  const progress = useSyncExternalStore(engine.subscribe, () => engine.read().progress);
  const { duration, checkpoints, phases } = instruction;
  const time = progress * duration;
  const stills = Boolean(instruction.rendererCapabilities.staticReason);
  const phase = phaseAt(phases, time);
  const selected = Math.max(0, checkpoints.findLastIndex((point) => point.time <= time + 1e-8));
  const atPoint = Math.abs(checkpoints[selected].time - time) < 1e-8;
  const previous = () => engine.seek(checkpoints[Math.max(0, selected - Number(atPoint))].time / duration);
  const next = () => engine.seek(checkpoints[selected + 1].time / duration);

  return <>
    {!stills && <div className={styles.scrubber}>
      <label htmlFor="movement-progress">Movement progress</label>
      <output aria-live="off">{Math.round(progress * 100)}%</output>
      <input id="movement-progress" type="range" min="0" max={duration} step="10"
        value={Math.round(time)} aria-valuetext={`${phase.label}, ${(time / 1000).toFixed(1)} of ${duration / 1000} animation seconds`}
        onChange={(event) => engine.seek(Number(event.target.value) / duration)} />
    </div>}
    <Navigation kind="checkpoint" previous={previous} next={next} canGoBack={time > 0} canGoNext={selected < checkpoints.length - 1}>
      <strong>{atPoint ? checkpoints[selected].label : phase.label}</strong>
    </Navigation>
  </>;
}

function Inspect<A extends string, V extends string>({ instruction, engine, renderer, inspectOptions, onInspectViewChange }: PanelProps<A, V>) {
  const [angle, setAngle] = useState(instruction.defaultAngle);
  const [variant, setVariant] = useState(instruction.defaultVariant);
  const [guides, setGuides] = useState<Overlay>();
  const example = instruction.examples.find((item) => item.id === variant) ?? instruction.examples[0];
  const comparison = example.comparison;
  const staticReason = instruction.rendererCapabilities.staticReason;
  const view = comparison?.angle ?? instruction.angles.find((item) => item.id === angle)?.id ?? instruction.defaultAngle;
  const angleLabel = instruction.angles.find((item) => item.id === view)?.label ?? view;

  function changeExample(id: V) {
    if (id === variant) return;
    const next = instruction.examples.find((item) => item.id === id)?.comparison;
    if (next) {
      engine.seek(next.time / instruction.duration);
      setGuides('alignment');
    } else {
      engine.pause();
    }
    setVariant(id);
    onInspectViewChange?.();
  }

  function startPlayback() {
    engine.start();
  }

  return <div className={styles.inspect}>
    <div className={comparison ? styles.comparison : styles.visual}>
      {comparison && <Stage engine={engine} renderer={renderer} angle={view} angleLabel={angleLabel}
        variant={instruction.defaultVariant} overlay={guides} label="Standard" />}
      <Stage engine={engine} renderer={renderer} angle={view} angleLabel={angleLabel}
        variant={variant} overlay={guides} label={comparison ? example.label : undefined} />
    </div>
    <div className={styles.inspectControls}>
      <Scrubber engine={engine} instruction={instruction} />
      {staticReason ? <p className={styles.note}>{staticReason}</p> : <div className={styles.stageActions}>
        <PlaybackButton engine={engine} play={startPlayback} />
        <SpeedControl engine={engine} duration={instruction.duration} />
      </div>}
      <div className={styles.inspectOptions}>
        <label>View <select value={view} disabled={Boolean(comparison)} onChange={(event) => {
          const next = instruction.angles.find((item) => item.id === event.target.value);
          if (next) {
            engine.pause();
            setAngle(next.id);
            onInspectViewChange?.();
          }
        }}>
          {instruction.angles.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <label>Guides <select value={guides ?? ''} onChange={(event) => {
          setGuides(instruction.rendererCapabilities.overlays.find((item) => item === event.target.value));
        }}>
          <option value="">None</option>
          {instruction.rendererCapabilities.overlays.filter((item) => item !== 'effort').map((item) =>
            <option key={item} value={item}>{item === 'contacts' ? 'Contact points' : 'Alignment'}</option>)}
        </select></label>
      </div>
      {inspectOptions}
      <fieldset className={styles.variants}><legend>Technique example</legend>
        <div>{instruction.examples.map((item) => <button type="button" key={item.id} aria-pressed={variant === item.id}
          onClick={() => changeExample(item.id)}>{item.label}</button>)}</div>
        <p>{example.explanation}</p>
      </fieldset>
    </div>
  </div>;
}

function MotionPanel<A extends string, V extends string>({ instruction, mode, openInspect, ...visual }: StudioProps<A, V> & { mode: Mode; openInspect: () => void }) {
  const [engine] = useState(() => new PlaybackEngine(instruction.duration));
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    function updatePreference() {
      setReduced(preference.matches);
      if (preference.matches) engine.pause();
    }
    function background() {
      if (document.hidden) engine.pause();
    }
    preference.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', background);
    return () => {
      preference.removeEventListener('change', updatePreference);
      document.removeEventListener('visibilitychange', background);
      engine.dispose();
    };
  }, [engine]);
  return mode === 'Learn'
    ? <Learn instruction={instruction} {...visual} engine={engine} reduced={reduced} openInspect={openInspect} />
    : <Inspect instruction={instruction} {...visual} engine={engine} reduced={reduced} />;
}

const modes = ['Learn', 'Inspect'] as const;

export function Studio<A extends string, V extends string>({ mode, setMode, modeAction, modeStatus, ...props }: StudioProps<A, V> & {
  mode: Mode; setMode: (mode: Mode) => void; modeAction?: ReactNode; modeStatus?: ReactNode;
}) {
  function activate(mode: Mode) {
    document.getElementById(`mode-${mode}`)?.focus({ preventScroll: true });
    setMode(mode);
  }
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, current: Mode) {
    const next = { ArrowLeft: current === 'Learn' ? 'Inspect' : 'Learn',
      ArrowRight: current === 'Learn' ? 'Inspect' : 'Learn', Home: 'Learn', End: 'Inspect' } as const;
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    activate(next[event.key as keyof typeof next]);
  }
  function openInspect() {
    activate('Inspect');
  }
  return <>
    <div className={modeAction ? styles.modeBar : undefined}>
      <div role="tablist" aria-label="Exercise mode" className={styles.tabs}>
        {modes.map((item) => <button key={item} role="tab" type="button" id={`mode-${item}`}
          aria-selected={mode === item} aria-controls={`panel-${item}`} tabIndex={mode === item ? 0 : -1}
          onKeyDown={(event) => moveTab(event, item)} onClick={() => activate(item)}>
          <Icon name={item === 'Learn' ? 'book' : 'inspect'} />{item}
        </button>)}
      </div>
      {modeAction}
    </div>
    {modeStatus}
    {modes.map((item) => <section key={item} role="tabpanel" hidden={mode !== item} tabIndex={0}
      aria-labelledby={`mode-${item}`} id={`panel-${item}`} className={styles.panel}>
      {mode === item && <MotionPanel {...props} mode={item} openInspect={openInspect} />}
    </section>)}
  </>;
}
