import { useEffect } from 'react';
import { exercises } from './catalogue';
import { exerciseHref } from './navigation';
import { routine } from './routine';
import { Icon } from './Icon';
import styles from './routine.module.css';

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

const lessonOf = (id: number) => {
  const exercise = exercises.find((entry) => entry.id === id);
  if (!exercise) throw new Error(`Routine refers to missing exercise ${id}`);
  return exercise.instruction;
};

export function RoutinePage() {
  useHiddenFromSearch();
  return <div className={styles.page}>
    <nav aria-label="Routine navigation"><a className={styles.back} href="#library"><Icon name="left" /> Library</a></nav>
    <h1 tabIndex={-1}>Daily routine</h1>
    <p className={styles.note}>Warm-up, stretch and mobility moves from one person’s daily routine, in three groups. The short instructions here are not sourced or reviewed, so keep every movement comfortable and stop if it hurts. Moves marked with a lesson link open the guided lesson with 3D.</p>
    {routine.map(({ name, items }) => <section key={name} className={styles.section}>
      <h2>{name}</h2>
      <ul>{items.map((item) => 'lesson' in item
        ? <li key={`lesson-${item.lesson}`} className={styles.item}>
            <h3>{lessonOf(item.lesson).conventionalName}</h3>
            <p>{lessonOf(item.lesson).purpose}</p>
            <a href={exerciseHref(item.lesson)}>Open the guided lesson</a>
          </li>
        : <li key={item.name} className={styles.item}>
            <h3>{item.name}</h3>
            <ul className={styles.cues}>{item.cues.map((cue) => <li key={cue}>{cue}</li>)}</ul>
            {item.caution && <p className={styles.caution}>{item.caution}</p>}
          </li>)}</ul>
    </section>)}
  </div>;
}
