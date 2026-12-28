import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { BridgeStudio } from './bridge/BridgeStudio';
import { ExerciseLesson } from './exercises/ExerciseLesson';
import { exerciseGroups, exercises } from './catalogue';
import type { Exercise } from './catalogue';
import { exerciseHref, oldRoutineHash, pageFromPath, routeFromHash } from './navigation';
import { PowerliftingPage, RoutinePage } from './RoutinePage';
import { videoReferences } from './video-references';
import { Icon } from './Icon';
import styles from './app.module.css';
import './theme.css';
import { id as appVersion } from '../release.json';
import { registerOffline } from './offline';

type Theme = 'system' | 'light' | 'dark';
const themes = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: Theme; label: string }[];

// The old routine address moves to the new one before anything is drawn.
function leaveOldAddress() {
  if (window.location.hash === oldRoutineHash) window.location.replace('/routine');
}
leaveOldAddress();
window.addEventListener('hashchange', leaveOldAddress);

// Set by the address the page was loaded from; the pages link back with a full load.
const page = pageFromPath(window.location.pathname);
const libraryHref = page ? '/#library' : '#library';

function subscribeRoute(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function ExercisePreview({ exercise }: { exercise: Exercise }) {
  return <div className={styles.preview} aria-hidden="true">
    <img src={`/previews/${exercise.number}.png`} width={320} height={180} alt="" loading="lazy" decoding="async" />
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

function ExerciseView({ exercise }: { exercise: Exercise }) {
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
      <p className={styles.eyebrow}>EXERCISE {exercise.number}<span>·</span>{exercise.alternative ? 'PROVISIONAL ALTERNATIVE' : 'PROVISIONAL GUIDE'}</p>
      <h1 tabIndex={-1}>{instruction.conventionalName}</h1>
      <p className={styles.description}>{exercise.title}</p>
      {exercise.alternative && <details className={styles.interpretation}><summary>About this chart interpretation</summary><p>{exercise.alternative}</p></details>}
    </div>
    {exercise.kind === 'bridge' ? <BridgeStudio />
      : <ExerciseLesson id={exercise.movement} instruction={exercise.instruction} />}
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

function App() {
  const hash = useSyncExternalStore(subscribeRoute, () => window.location.hash);
  const route = page ? undefined : routeFromHash(hash);
  const exercise = route ? exercises.find(({ id }) => id === route.id) : undefined;
  // The library keeps its scroll position while a lesson is open.
  const screen = page?.name ?? exercise?.id;
  const lastScreen = useRef(screen);
  const libraryScroll = useRef(0);
  const main = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState(loadTheme);

  function saveLibraryScroll() {
    if (!page && !routeFromHash(window.location.hash)) libraryScroll.current = window.scrollY;
  }

  useEffect(() => {
    try {
      if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    } catch { /* Restricted history API. */ }
  }, []);

  useEffect(() => {
    if (screen !== undefined) return;
    window.addEventListener('scroll', saveLibraryScroll, { passive: true });
    return () => window.removeEventListener('scroll', saveLibraryScroll);
  }, [screen]);

  useLayoutEffect(() => {
    if (screen === lastScreen.current) return;
    lastScreen.current = screen;
    if (screen === undefined) {
      window.scrollTo(0, libraryScroll.current);
    } else {
      window.scrollTo(0, 0);
    }
    const destination = main.current?.querySelector('h1') ?? main.current;
    destination?.focus({ preventScroll: true });
  }, [screen]);

  useEffect(() => {
    const preference = matchMedia('(prefers-color-scheme: dark)');
    function apply() {
      const root = document.documentElement;
      root.dataset.theme = theme === 'system' ? (preference.matches ? 'dark' : 'light') : theme;
      const paper = getComputedStyle(root).getPropertyValue('--paper').trim();
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper);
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

  function cycleTheme() {
    const index = themes.findIndex(({ value }) => value === theme);
    updateTheme(themes[(index + 1) % themes.length].value);
  }

  return <>
    <a className={styles.skip} href="#main-content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main-content')?.focus();
    }}>Skip to content</a>
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <a className={styles.brand} href={libraryHref}><span><Icon name="brand" /></span>Mobility</a>
        <button type="button" className={styles.appearance}
          aria-label={`Appearance, ${themes.find(({ value }) => value === theme)?.label ?? 'System'}`} onClick={cycleTheme}>
          <Icon name={theme} />
        </button>
      </div>
    </header>
    <main id="main-content" tabIndex={-1} className={styles.main} ref={main} aria-label={exercise || page ? undefined : 'Exercise library'}>
      {route && exercise ? <ExerciseView key={exercise.id} exercise={exercise} />
        : page?.name === 'routine' ? <RoutinePage />
        : page?.name === 'powerlifting' ? <PowerliftingPage initialTab={page.tab} />
        : <Library onLeave={saveLibraryScroll} />}
    </main>
    <footer className={styles.footer}>
      <p>General exercise instruction, not medical advice. Check with a clinician first if you have a recent injury or surgery, are pregnant, or have dizziness, numbness or a bone or joint condition.</p>
      <span>Mobility</span><span>v{appVersion} · Instructional preview</span></footer>
  </>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(<App />);
registerOffline();
