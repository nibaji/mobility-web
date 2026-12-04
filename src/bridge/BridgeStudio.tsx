import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, ComponentType } from 'react';
import { Studio } from '../instruction/Studio';
import type { Mode } from '../instruction/Studio';
import type { Instruction, RenderInstruction } from '../instruction/definition';
import { Instructor } from './Instructor';
import { bridgeDefinition } from './definition';
import type { Variant } from './movement';
import type { ThreeStageProps } from './ThreeStage';
import { defaultCamera } from './three-view';
import type { BridgeView, CameraAdjustment } from './three-view';
import styles from './experiment.module.css';

const instruction3d: Instruction<BridgeView, Variant> = {
  ...bridgeDefinition,
  angles: [...bridgeDefinition.angles, { id: 'oblique', label: 'Oblique view' }],
};

const RenderContext = createContext<{
  Stage: ComponentType<ThreeStageProps> | null;
  adjustment: CameraAdjustment;
  onFailure: () => void;
}>({ Stage: null, adjustment: defaultCamera, onFailure() {} });

function BridgeRenderer(props: RenderInstruction<BridgeView, Variant>) {
  const { Stage, adjustment, onFailure } = useContext(RenderContext);
  if (Stage) return <Stage {...props} adjustment={adjustment} onFailure={onFailure} />;
  return <Instructor {...props} angle={props.angle === 'oblique' ? 'side' : props.angle} />;
}

const cameraControls = [
  { id: 'orbit', label: 'Orbit', min: -180, max: 180, step: 2, unit: '°', scale: 1 },
  { id: 'elevation', label: 'Tilt', min: -20, max: 48, step: 1, unit: '°', scale: 1 },
  { id: 'zoom', label: 'Zoom', min: 0.65, max: 1, step: .01, unit: '%', scale: 100 },
] as const;

function CameraControls({ adjustment, adjust, reset }: {
  adjustment: CameraAdjustment;
  adjust: (event: ChangeEvent<HTMLInputElement>) => void;
  reset: () => void;
}) {
  return <fieldset className={styles.camera}>
    <legend>3D camera</legend>
    {cameraControls.map(({ id, label, min, max, step, unit, scale }) => {
      const value = `${Math.round(adjustment[id] * scale)}${unit}`;
      return <label key={id}>
        <span id={`camera-${id}`}>{label}</span>
        <input type="range" name={id} aria-labelledby={`camera-${id}`} aria-valuetext={value}
          min={min} max={max} step={step} value={adjustment[id]} onChange={adjust} />
        <output aria-hidden="true">{value}</output>
      </label>;
    })}
    <button type="button" onClick={reset}>Reset camera</button>
  </fieldset>;
}

export function BridgeStudio({ mode, setMode }: { mode: Mode; setMode: (mode: Mode) => void }) {
  const [selected, setSelected] = useState(false);
  const [loaded, setLoaded] = useState<ComponentType<ThreeStageProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const [camera, setCamera] = useState(defaultCamera);

  const onFailure = useCallback(() => {
    setFailed(true);
    setSelected(false);
  }, []);

  useEffect(() => {
    if (!selected || loaded) return;
    let current = true;
    import('./ThreeStage').then(({ ThreeStage }) => {
      if (current) setLoaded(() => ThreeStage);
    }, () => {
      if (current) onFailure();
    });
    return () => { current = false; };
  }, [selected, loaded, onFailure]);

  function reset() {
    setCamera(defaultCamera);
  }

  function adjust(event: ChangeEvent<HTMLInputElement>) {
    const { name, valueAsNumber } = event.currentTarget;
    setCamera((current) => ({ ...current, [name]: valueAsNumber }));
  }

  function select(event: ChangeEvent<HTMLSelectElement>) {
    setFailed(false);
    setSelected(event.currentTarget.value === '3d');
    reset();
  }

  const Stage = selected ? loaded : null;
  const adjustment = mode === 'Inspect' ? camera : defaultCamera;
  const render = useMemo(() => ({ Stage, adjustment, onFailure }), [Stage, adjustment, onFailure]);

  const modeAction = <select className={styles.selector} aria-label="Experimental renderer"
    value={selected ? '3d' : 'svg'} onChange={select}>
    <option value="svg">SVG (default)</option>
    <option value="3d">3D (experimental)</option>
  </select>;
  const status = failed ? '3D is unavailable. Showing SVG.' : selected && !loaded ? 'Loading 3D…' : null;

  return <RenderContext.Provider value={render}>
    <Studio instruction={Stage ? instruction3d : bridgeDefinition} renderer={BridgeRenderer} mode={mode} setMode={setMode}
      modeAction={modeAction} modeStatus={status && <p className={styles.status} role="status">{status}</p>}
      inspectOptions={Stage ? <CameraControls adjustment={camera} adjust={adjust} reset={reset} /> : undefined}
      onInspectViewChange={Stage ? reset : undefined} />
  </RenderContext.Provider>;
}
