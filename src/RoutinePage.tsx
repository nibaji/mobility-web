import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from './Icon';
import { OrbitHandle } from './instruction/GuidedStudio';
import { GuidedViewport } from './instruction/GuidedViewport';
import { exerciseHref } from './navigation';
import { PlaybackEngine } from './playback/engine';
import { routineGroups } from './routine-items';
import type { RoutineEntry } from './routine-items';
import { adjustCamera, presetView } from './three/view';
import styles from './routine.module.css';

const reducedMotion = '(prefers-reduced-motion: reduce)';
const noop = () => {};

// Search engines are asked to skip the page while it is open.
function useHiddenFromSearch() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.append(meta);
    const title = document.title;
    document.title = 'Daily routine · Mobility';
    return () => { meta.remove(); document.title = title; };
  }, []);
}

function Card({ entry, live, onPlay, onStop, onOpen }: {
  entry: RoutineEntry; live: boolean; onPlay: (key: string) => void; onStop: () => void; onOpen: (entry: RoutineEntry) => void;
}) {
  const { three } = entry;
  const engine = useMemo(() => three && new PlaybackEngine(three.instruction.duration), [three]);
  const [camera, setCamera] = useState(() => three && presetView(three.presets[0]));
  const subscribe = useCallback((listener: () => void) => engine?.subscribe(listener) ?? noop, [engine]);
  const playing = useSyncExternalStore(subscribe, () => engine?.read().status === 'playing');
  const [message, setMessage] = useState('');

  useEffect(() => () => engine?.dispose(), [engine]);
  useEffect(() => {
    if (live) return;
    engine?.pause();
    engine?.seek(0);
    if (three) setCamera(presetView(three.presets[0]));
  }, [engine, live, three]);

  const reset = useCallback(() => { if (three) setCamera(presetView(three.presets[0])); }, [three]);
  const adjust = useCallback((yaw: number, pitch: number, scale: number) => {
    setCamera((view) => view && adjustCamera(view, yaw, pitch, scale));
  }, []);

  // A slow first load can stall frames long enough for the engine to treat it as an interruption and pause.
  // The user pressed play, so start the loop again once the scene is ready.
  const wanted = useRef(false);
  useEffect(() => { if (!live) wanted.current = false; }, [live]);
  const onReady = useCallback(() => {
    if (wanted.current && engine && engine.read().status !== 'playing') engine.playLoop();
  }, [engine]);

  function toggle() {
    if (!engine) return;
    setMessage('');
    if (!live) {
      wanted.current = true;
      onPlay(entry.key);
      engine.playLoop();
    } else if (playing) {
      wanted.current = false;
      engine.pause();
    } else {
      wanted.current = true;
      engine.playLoop();
    }
  }

  const failed = useCallback(() => {
    engine?.pause();
    setMessage('3D is unavailable here.');
    onStop();
  }, [engine, onStop]);

  return <li className={styles.card}>
    <div className={styles.stage}>
      {live && three && camera && engine
        ? <GuidedViewport engine={engine} title={entry.name} view={camera} load={three.load} adjust={adjust} reset={reset}
          onReady={onReady} onFailure={failed} />
        : entry.preview
          ? <img src={entry.preview} width={320} height={180} alt="" loading="lazy" decoding="async" />
          : <span className={styles.soon}>3D demonstration coming</span>}
      {three && <button type="button" className={styles.cardPlay} aria-label={`${live && playing ? 'Pause' : 'Play'} preview of ${entry.name}`} onClick={toggle}>
        <Icon name={live && playing ? 'pause' : 'play'} />
      </button>}
      {/* Turning a still card brings its 3D view up first, paused. */}
      {three && <span onPointerDown={() => { if (!live) onPlay(entry.key); }}>
        <OrbitHandle adjust={adjust} className={styles.orbit} />
      </span>}
    </div>
    <button type="button" className={styles.open} onClick={() => onOpen(entry)}>
      <span>{entry.name}</span>
      {message && <small>{message}</small>}
    </button>
  </li>;
}

function Modal({ entry, onClose }: { entry: RoutineEntry; onClose: () => void }) {
  const { three } = entry;
  const dialog = useRef<HTMLDialogElement>(null);
  const [engine] = useState(() => three && new PlaybackEngine(three.instruction.duration));
  const [camera, setCamera] = useState(() => three && presetView(three.presets[0]));
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(three ? 'loading' : 'failed');
  const subscribe = useCallback((listener: () => void) => engine?.subscribe(listener) ?? noop, [engine]);
  const playing = useSyncExternalStore(subscribe, () => engine?.read().status === 'playing');

  useEffect(() => {
    dialog.current?.showModal();
    return () => { dialog.current?.close(); };
  }, []);
  useEffect(() => () => engine?.dispose(), [engine]);
  useEffect(() => {
    function pauseIfHidden() { if (document.hidden) engine?.pause(); }
    document.addEventListener('visibilitychange', pauseIfHidden);
    return () => document.removeEventListener('visibilitychange', pauseIfHidden);
  }, [engine]);

  const reset = useCallback(() => { if (three) setCamera(presetView(three.presets[0])); }, [three]);
  const adjust = useCallback((yaw: number, pitch: number, scale: number) => {
    setCamera((view) => view && adjustCamera(view, yaw, pitch, scale));
  }, []);
  const onReady = useCallback(() => {
    setStatus('ready');
    if (!matchMedia(reducedMotion).matches) engine?.playLoop();
  }, [engine]);
  const onFailure = useCallback(() => { engine?.pause(); setStatus('failed'); }, [engine]);

  const ready = status === 'ready';
  return <dialog ref={dialog} className={styles.modal} aria-labelledby="routine-title" onClose={onClose}
    onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
    <div className={styles.modalBody}>
      <header className={styles.modalHeader}>
        <h2 id="routine-title">{entry.name}</h2>
        <button type="button" className={styles.iconButton} aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      </header>
      <div className={styles.frame}>
        {three && camera && engine && status !== 'failed' && <GuidedViewport engine={engine} title={entry.name} view={camera} load={three.load}
          adjust={adjust} reset={reset} onReady={onReady} onFailure={onFailure} />}
        {ready && <OrbitHandle adjust={adjust} className={styles.orbit} />}
        <p className={ready ? styles.srOnly : styles.status} role="status">
          {!three ? 'A 3D demonstration of this move has not been built yet. The steps are below.'
            : status === 'loading' ? 'Loading 3D demonstration…'
              : status === 'failed' ? '3D is unavailable here. The steps are below.' : '3D demonstration ready.'}
        </p>
      </div>
      <div className={styles.controls}>
        <button type="button" className={styles.iconButton} disabled={!ready} aria-label={playing ? 'Pause' : 'Play'}
          onClick={() => playing ? engine?.pause() : engine?.playLoop()}><Icon name={playing ? 'pause' : 'play'} /></button>
        <button type="button" className={styles.iconButton} disabled={!ready} aria-label="Reset view" onClick={reset}><Icon name="reset" /></button>
      </div>
      <p className={styles.help}>Drag, or hold the 3D handle and move a finger, to rotate. Scroll or pinch to zoom.</p>
      <section className={styles.info} aria-label={`About ${entry.name}`}>
        <h3>What it is for</h3>
        <p>{entry.purpose}</p>
        <h3>What it targets</h3>
        <p>{entry.targets}</p>
        <h3>Steps</h3>
        <ol>{entry.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        {entry.caution && <p className={styles.caution}>{entry.caution}</p>}
        {entry.video && <p><a href={entry.video.url} target="_blank" rel="noopener noreferrer">Watch a video: {entry.video.title} ({entry.video.source}, opens in a new tab)</a></p>}
        {entry.video?.note && <p className={styles.caution}>{entry.video.note}</p>}
        {entry.lesson !== undefined && <p><a href={exerciseHref(entry.lesson)}>Open the full guided lesson</a></p>}
      </section>
    </div>
  </dialog>;
}

export function RoutinePage() {
  useHiddenFromSearch();
  const [liveKey, setLiveKey] = useState<string>();
  const [open, setOpen] = useState<RoutineEntry>();
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    function stopIfHidden() { if (document.hidden) setLiveKey(undefined); }
    document.addEventListener('visibilitychange', stopIfHidden);
    return () => document.removeEventListener('visibilitychange', stopIfHidden);
  }, []);

  const stop = useCallback(() => setLiveKey(undefined), []);
  const openEntry = useCallback((entry: RoutineEntry) => {
    opener.current = document.activeElement;
    setLiveKey(undefined);
    setOpen(entry);
  }, []);
  const close = useCallback(() => {
    setOpen(undefined);
    if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
  }, []);

  return <div className={styles.page}>
    <nav aria-label="Routine navigation"><a className={styles.back} href="#library"><Icon name="left" /> Library</a></nav>
    <h1 tabIndex={-1}>Daily routine</h1>
    <p className={styles.note}>Warm-up, stretch and mobility moves from one person’s daily routine, in three groups. Press play on a card for a 3D preview, or open a move for the 3D view, its description and a video. The short instructions are not sourced or reviewed, so keep every movement comfortable and stop if it hurts.</p>
    {routineGroups.map(({ name, entries }) => <section key={name} className={styles.section}>
      <h2>{name}</h2>
      <ul>{entries.map((entry) => <Card key={entry.key} entry={entry} live={liveKey === entry.key}
        onPlay={setLiveKey} onStop={stop} onOpen={openEntry} />)}</ul>
    </section>)}
    {open && <Modal key={open.key} entry={open} onClose={close} />}
  </div>;
}
