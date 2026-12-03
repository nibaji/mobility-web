import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Studio } from './instruction/Studio';
import type { Mode } from './instruction/Studio';
import type { RenderInstruction } from './instruction/definition';
import { Instructor } from './bridge/Instructor';
import { ExerciseFigure } from './exercises/Figure';
import type { Example, View } from './exercises/Figure';
import { categories, exercises } from './catalogue';
import type { Exercise } from './catalogue';
import { exerciseHref, routeFromHash } from './navigation';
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

function Library() {
  return <div className={styles.library}>
    <div className={styles.libraryHeading}>
      <p className={styles.eyebrow}>22 EXERCISES</p>
      <h1>Exercise library</h1>
      <p>Choose an exercise to learn the setup, movement and technique.</p>
    </div>
    <a href={exerciseHref(22)} className={styles.feature}>
      <Instructor progress={.39} angle="side" variant="standard" />
      <div>
        <span className={styles.eyebrow}>FLOOR STRENGTH</span>
        <h2>Glute Bridge</h2>
        <span>Open exercise 22 <Icon name="right" /></span>
      </div>
    </a>
    <div className={styles.categoryGrid}>
      {categories.map(({ name, range }) => <section className={styles.category} key={name}>
        <h2>{name}</h2>
        <ul>{exercises.filter(({ id }) => id >= range[0] && id <= range[1]).map((exercise) => <li key={exercise.id}>
          <span className={styles.number}>{exercise.number}</span>
          <a href={exerciseHref(exercise.id)}>{exercise.title}</a>
          <span className={styles.status}>{exercise.alternative ? 'Alternative' : exercise.availability === 'static' ? 'Illustrated guide' : 'Animation'}</span>
        </li>)}</ul>
      </section>)}
    </div>
  </div>;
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
  return <>
    <div className={styles.exercise}>
      <a className={styles.back} href="#library"><Icon name="left" /> Exercise library</a>
      <p className={styles.eyebrow}>EXERCISE {exercise.number}<span>·</span>{exercise.alternative ? 'CONVENTIONAL ALTERNATIVE' : 'PROVISIONAL GUIDE'}</p>
      <h1>{instruction.conventionalName}</h1>
      <p className={styles.description}>{exercise.title}</p>
      {exercise.alternative && <details className={styles.interpretation}><summary>About this chart interpretation</summary><p>{exercise.alternative}</p></details>}
    </div>
    {exercise.kind === 'bridge' ? <Studio instruction={exercise.instruction} renderer={Instructor} mode={mode} setMode={setMode} />
      : Renderer && <Studio instruction={exercise.instruction} renderer={Renderer} mode={mode} setMode={setMode} />}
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
  const exercise = route ? exercises[route.id-1] : undefined;
  const [theme, setTheme] = useState(loadTheme);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [hash]);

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
        <nav aria-label="Main navigation" className={styles.nav}>
          <a href="#library" aria-current={!route ? 'page' : undefined}>Library</a>
          <a href={exerciseHref(exercise?.id ?? 22)} aria-current={route ? 'page' : undefined}>Studio</a>
        </nav>
        <select className={styles.appearance} aria-label="Appearance" value={theme}
          onChange={(event) => updateTheme(event.target.value)}>
          <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </div>
    </header>
    <main id="main-content" tabIndex={-1} className={styles.main}>
      {route && exercise ? <ExerciseView key={exercise.id} exercise={exercise} mode={route.mode} /> : <Library />}
    </main>
    <UpdateNotice />
    <footer className={styles.footer}><span>Mobility</span><span>v{appVersion} · Instructional preview</span></footer>
  </>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(<App />);
registerOffline();
