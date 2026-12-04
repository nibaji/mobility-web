import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Studio } from './instruction/Studio';
import type { Mode } from './instruction/Studio';
import type { RenderInstruction } from './instruction/definition';
import { Instructor } from './bridge/Instructor';
import { ExerciseFigure } from './exercises/Figure';
import type { Example, View } from './exercises/Figure';
import { exerciseGroups, exercises } from './catalogue';
import type { Exercise } from './catalogue';
import { exerciseHref, routeFromHash } from './navigation';
import { videoReferences } from './video-references';
import { Icon } from './Icon';
import styles from './app.module.css';
import './theme.css';
import { id as appVersion } from '../release.json';
import { applyUpdate, canUpdate, registerOffline, subscribeUpdate } from './offline';

type Theme = 'system' | 'light' | 'dark';

function subscribeRoute(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function previewProgress(exercise: Exercise) {
  if (exercise.kind === 'bridge') return 2300 / exercise.instruction.duration;
  const pose = exercise.instruction.steps[1]?.pose ?? 0;
  return pose / exercise.instruction.duration;
}

function ExercisePreview({ exercise }: { exercise: Exercise }) {
  const progress = previewProgress(exercise);
  return <div className={styles.preview} aria-hidden="true">
    {exercise.kind === 'bridge'
      ? <Instructor progress={progress} angle={exercise.instruction.defaultAngle} variant={exercise.instruction.defaultVariant} />
      : <ExerciseFigure id={exercise.movement} label={exercise.instruction.conventionalName} progress={progress}
          angle={exercise.instruction.defaultAngle} variant={exercise.instruction.defaultVariant} />}
  </div>;
}

function Library({ onLeave }: { onLeave: () => void }) {
  return <div className={styles.library} onClickCapture={onLeave}>
    {exerciseGroups.map(({ name, entries }) => <section className={styles.category} key={name}>
      <h2>{name}</h2>
      <ul>{entries.map((exercise) => <li key={exercise.id}>
        <a className={styles.card} href={exerciseHref(exercise.id)}>
          <ExercisePreview exercise={exercise} />
          <span className={styles.cardLabel}>
            <span className={styles.number}>{exercise.number}</span>
            <span>{exercise.title}</span>
          </span>
        </a>
      </li>)}</ul>
    </section>)}
  </div>;
}

function ExerciseLink({ direction, exercise }: { direction: 'Previous' | 'Next'; exercise?: Exercise }) {
  const label = <>
    {direction === 'Previous' && <Icon name="left" />}
    {direction}
    {direction === 'Next' && <Icon name="right" />}
  </>;
  return exercise
    ? <a href={exerciseHref(exercise.id)}>{label}</a>
    : <button type="button" disabled>{label}</button>;
}

function ExerciseView({ exercise, mode }: { exercise: Exercise; mode: Mode }) {
  function setMode(next: Mode) {
    window.location.hash = exerciseHref(exercise.id,next);
  }
  const [Renderer] = useState(() => {
    if (exercise.kind !== 'catalogue') return undefined;
    return function MovementFigure(props: RenderInstruction<View,Example>) {
      return <ExerciseFigure {...props} id={exercise.movement} label={exercise.instruction.conventionalName} />;
    };
  });
  const { instruction } = exercise;
  const position = exercises.indexOf(exercise);
  const video = videoReferences[exercise.id];
  return <>
    <nav aria-label="Exercise navigation" className={styles.exerciseNav}>
      <a className={styles.back} href="#library"><Icon name="left" /> Library</a>
      <div className={styles.neighbours}>
        <ExerciseLink direction="Previous" exercise={exercises[position - 1]} />
        <ExerciseLink direction="Next" exercise={exercises[position + 1]} />
      </div>
    </nav>
    <div className={styles.exercise}>
      <p className={styles.eyebrow}>EXERCISE {exercise.number}<span>·</span>{exercise.alternative ? 'CONVENTIONAL ALTERNATIVE' : 'PROVISIONAL GUIDE'}</p>
      <h1 tabIndex={-1}>{instruction.conventionalName}</h1>
      <p className={styles.description}>{exercise.title}</p>
      {exercise.alternative && <details className={styles.interpretation}><summary>About this chart interpretation</summary><p>{exercise.alternative}</p></details>}
    </div>
    {exercise.kind === 'bridge' ? <Studio instruction={exercise.instruction} renderer={Instructor} mode={mode} setMode={setMode} />
      : Renderer && <Studio instruction={exercise.instruction} renderer={Renderer} mode={mode} setMode={setMode} />}
    {video && <details className={styles.videoReference}>
      <summary>Video reference</summary>
      <p><strong>{video.title}</strong> · {video.publisher}</p>
      {video.note && <p>{video.note}</p>}
      <p><a href={video.url} target="_blank" rel="noopener noreferrer">Watch on YouTube (opens in a new tab)</a></p>
    </details>}
  </>;
}

function loadTheme(): Theme {
  try {
    const value = window.localStorage.getItem('mobility.theme');
    if (value === 'light' || value === 'dark') return value;
  } catch { /* The app works with storage disabled. */ }
  return 'system';
}

function UpdateNotice() {
  const update = useSyncExternalStore(subscribeUpdate, canUpdate);
  return update && <p className={styles.update}>An updated guide is ready. <button type="button" onClick={applyUpdate}>Reload to update</button></p>;
}

function App() {
  const hash = useSyncExternalStore(subscribeRoute, () => window.location.hash);
  const route = routeFromHash(hash);
  const exercise = route ? exercises.find(({ id }) => id === route.id) : undefined;
  const exerciseId = exercise?.id;
  const lastExerciseId = useRef(exerciseId);
  const libraryScroll = useRef(0);
  const main = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState(loadTheme);

  function saveLibraryScroll() {
    if (!routeFromHash(window.location.hash)) libraryScroll.current = window.scrollY;
  }

  useEffect(() => {
    try {
      if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    } catch { /* Restricted history API. */ }
  }, []);

  useEffect(() => {
    if (exerciseId !== undefined) return;
    window.addEventListener('scroll', saveLibraryScroll, { passive: true });
    return () => window.removeEventListener('scroll', saveLibraryScroll);
  }, [exerciseId]);

  useLayoutEffect(() => {
    if (exerciseId === lastExerciseId.current) return;
    lastExerciseId.current = exerciseId;
    if (exerciseId === undefined) {
      window.scrollTo(0, libraryScroll.current);
    } else {
      window.scrollTo(0, 0);
    }
    const destination = main.current?.querySelector('h1') ?? main.current;
    destination?.focus({ preventScroll: true });
  }, [exerciseId]);

  useEffect(() => {
    const preference = matchMedia('(prefers-color-scheme: dark)');
    function apply() {
      document.documentElement.dataset.theme = theme === 'system' ? (preference.matches ? 'dark' : 'light') : theme;
    }
    apply();
    preference.addEventListener('change', apply);
    return () => preference.removeEventListener('change', apply);
  }, [theme]);

  function updateTheme(next: string) {
    if (next !== 'system' && next !== 'light' && next !== 'dark') return;
    setTheme(next);
    try { window.localStorage.setItem('mobility.theme', next); } catch { /* Restricted storage. */ }
  }

  return <>
    <a className={styles.skip} href="#main-content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main-content')?.focus();
    }}>Skip to content</a>
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <a className={styles.brand} href="#library"><span><Icon name="brand" /></span>Mobility</a>
        <select className={styles.appearance} aria-label="Appearance" value={theme}
          onChange={(event) => updateTheme(event.target.value)}>
          <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </div>
    </header>
    <main id="main-content" tabIndex={-1} className={styles.main} ref={main} aria-label={exercise ? undefined : 'Exercise library'}>
      {route && exercise ? <ExerciseView key={exercise.id} exercise={exercise} mode={route.mode} /> : <Library onLeave={saveLibraryScroll} />}
    </main>
    <UpdateNotice />
    <footer className={styles.footer}><span>Mobility</span><span>v{appVersion} · Instructional preview</span></footer>
  </>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(<App />);
registerOffline();
