import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Studio } from './instruction/Studio';
import type { Mode } from './instruction/Studio';
import { Instructor } from './bridge/Instructor';
import { categories, exercises } from './catalogue';
import { Icon } from './Icon';
import styles from './app.module.css';
import './theme.css';

type Route = Mode | 'Library';

function routeAtHash(): Route {
  switch (window.location.hash) {
    case '#learn': return 'Learn';
    case '#inspect': return 'Inspect';
    default: return 'Library';
  }
}

function subscribeRoute(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

const featuredExercise = exercises.find((exercise) => exercise.instruction);
if (!featuredExercise?.instruction) throw new Error('Missing featured instruction');
const { instruction } = featuredExercise;

function Library() {
  return <div className={styles.library}>
    <div className={styles.libraryHeading}>
      <p className={styles.eyebrow}>22 EXERCISES</p>
      <h1>Exercise library</h1>
      <p>Browse the full mobility sequence by movement area.</p>
    </div>
    <a href="#learn" className={styles.feature}>
      <Instructor progress={.39} angle={instruction.defaultAngle} variant={instruction.defaultVariant} />
      <div>
        <span className={styles.eyebrow}>AVAILABLE TO TRY</span>
        <h2>{instruction.conventionalName}</h2>
        <span>Open exercise {featuredExercise?.number} <Icon name="right" /></span>
      </div>
    </a>
    <div className={styles.categoryGrid}>
      {categories.map(({ name, range, description }) => <section className={styles.category} key={name}>
        <h2>{name}</h2>
        <p>{description}</p>
        <ul>{exercises.filter(({ id }) => id >= range[0] && id <= range[1]).map((exercise) => <li key={exercise.id}>
          <span className={styles.number}>{exercise.number}</span>
          {exercise.instruction ? <a href="#learn">{exercise.title}</a> : <span>{exercise.title}</span>}
          <span className={styles.status}>{exercise.status}</span>
        </li>)}</ul>
      </section>)}
    </div>
  </div>;
}

function App() {
  const route = useSyncExternalStore(subscribeRoute, routeAtHash);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function setMode(mode: Mode) {
    window.location.hash = mode.toLowerCase();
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
          <a href="#library" aria-current={route === 'Library' ? 'page' : undefined}>Library</a>
          <a href="#learn" aria-current={route !== 'Library' ? 'page' : undefined}>Studio</a>
        </nav>
        <button type="button" className={styles.themeButton} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </div>
    </header>
    <main id="main-content" tabIndex={-1} className={styles.main}>
      {route === 'Library' ? <Library /> : <>
        <div className={styles.exercise}>
          <a className={styles.back} href="#library"><Icon name="left" /> Exercise library</a>
          <p className={styles.eyebrow}>EXERCISE {featuredExercise?.number}</p>
          <h1>{instruction.conventionalName}</h1>
          <p className={styles.description}>{featuredExercise?.title}</p>
        </div>
        <Studio instruction={instruction} renderer={Instructor} mode={route} setMode={setMode} />
      </>}
    </main>
    <footer className={styles.footer}><span>Mobility</span><span>Instructional prototype</span></footer>
  </>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(<App />);
