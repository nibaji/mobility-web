import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { exercises } from '../src/catalogue';
import { Instructor } from '../src/bridge/Instructor';
import { ExerciseFigure } from '../src/exercises/Figure';
import type { Exercise } from '../src/catalogue';

const files = [
  { name: 'mobility-poses-neck-and-shoulders.svg', from: 1, to: 9 },
  { name: 'mobility-poses-spine-and-hips.svg', from: 10, to: 17 },
  { name: 'mobility-poses-ankles-and-core.svg', from: 18, to: 22 },
];

function graphics(exercise: Exercise, progress: number) {
  if (exercise.kind === 'bridge') return renderToStaticMarkup(<Instructor progress={progress} angle="side" variant="standard" overlay="alignment" />);
  return renderToStaticMarkup(<ExerciseFigure id={exercise.movement} label={exercise.instruction.conventionalName} progress={progress}
    angle={exercise.instruction.defaultAngle} variant="standard" overlay={progress === 0 ? 'contacts' : 'alignment'} />);
}

function escapeText(value: string) {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;');
}

export function renderCatalogue() {
  const theme = readFileSync('src/theme.css','utf8').split(":root[data-theme='dark']")[0].replace(':root','svg');
  const styles = readFileSync('src/bridge/figure.module.css','utf8').replace(/\.([a-z]+)/g,(_,name) => `[class*="_${name}_"]`);
  let scenes = 0;
  for (const {name,from,to} of files) {
    const height = 64+(to-from+1)*214;
    const rows = exercises.slice(from-1,to).map((exercise,index) => {
      const steps = exercise.instruction.steps;
      const snapshots = [
        { label: 'Setup', progress: 0 },
        { label: steps[1].label, progress: steps[1].pose/exercise.instruction.duration },
        { label: steps.at(-1)!.label, progress: steps.at(-1)!.pose/exercise.instruction.duration },
        { label: 'Finish', progress: 1 },
      ];
      const poses = snapshots.map(({label,progress},i) => {
        const markup = graphics(exercise,progress);
        assert.match(markup,/<svg[^>]*viewBox="0 0 480 270"/);
        assert.doesNotMatch(markup,/NaN|Infinity/);
        scenes++;
        const x = 18+i*280;
        return `<text x="${x+4}" y="55" font-size="13">${escapeText(label)}</text><svg x="${x}" y="63" width="268" height="151" viewBox="0 0 480 270">${markup}</svg>`;
      }).join('');
      const type = exercise.availability === 'static' ? ' · static illustrations' : '';
      return `<g transform="translate(0 ${42+index*214})"><text x="18" y="29" font-size="19" font-weight="600">${exercise.number} · ${escapeText(exercise.instruction.conventionalName+type)}</text>${poses}</g>`;
    }).join('');
    writeFileSync('dist/'+name,`<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="${height}" viewBox="0 0 1140 ${height}">
    <style>${theme} ${styles} text { font-family: Helvetica, sans-serif; fill: #213b32; }</style>
    <rect width="1140" height="${height}" fill="#f7f4ec"/>
    <text x="18" y="36" font-size="26" font-weight="700">Mobility V1 · SVG pose review</text>
    ${rows}</svg>`);
  }
  console.log(`Rendered ${scenes} exercise snapshots in 3 review sheets.`);
}
