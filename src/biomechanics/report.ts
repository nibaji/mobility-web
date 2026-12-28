// node src/biomechanics/report.ts [lesson number | routine key | all | lessons | routine | limits] [--angles]
// Lists every biomechanics or physics failure with its worst value, the limit and the time. --angles adds each joint's range.
import { pathToFileURL } from 'node:url';
import { checkMovement } from './check.ts';
import type { Finding } from './check.ts';
import { limits } from './limits.ts';
import { subjects } from './subjects.ts';

const number = (value: number) => Math.abs(value) < 10 ? value.toFixed(1) : value.toFixed(0);

export function describe({ label, value, limit, unit, at, from, to, share }: Finding, duration: number) {
  const time = `${(at * duration).toFixed(1)}s (${at.toFixed(2)})`;
  const span = share > .015 ? `, ${Math.round(share * 100)}% of the loop between ${from.toFixed(2)} and ${to.toFixed(2)}` : '';
  return `${label}: ${number(value)}${unit}, limit ${number(limit)}${unit}, at ${time}${span}`;
}

function main([target = 'all', flag]: string[]) {
  if (target === 'limits') {
    for (const { label, low, high, unit, positive, basis } of Object.values(limits)) console.log(`${label} | ${low} to ${high}${unit} | + is ${positive} | ${basis}`);
    return;
  }
  const chosen = subjects.filter(({ key }, i) => target === 'all' || key === target || (target === 'lessons' && i < 22) || (target === 'routine' && i >= 22));
  if (!chosen.length) {
    console.error(`No movement "${target}". Use a lesson number (1-22), all, lessons, routine, limits, or one of:\n${subjects.slice(22).map(({ key }) => key).join('\n')}`);
    process.exitCode = 2;
    return;
  }
  let failing = 0;
  for (const subject of chosen) {
    const ranges = new Map<string, [number, number, number, number]>();
    const found = checkMovement(subject, flag !== '--angles' ? {} : { onFrame(p, readings, { outside }) {
      for (const { id, side, value } of [...readings, { id: 'outside support', side: undefined, value: outside }]) {
        const key = side ? `${side} ${id}` : id, seen = ranges.get(key) ?? ranges.set(key, [value, value, p, p]).get(key)!;
        if (value < seen[0]) { seen[0] = value; seen[2] = p; }
        if (value > seen[1]) { seen[1] = value; seen[3] = p; }
      }
    } });
    if (found.length) failing++;
    console.log(`\n${subject.name} (${subject.duration.toFixed(1)} s): ${found.length ? `${found.length} failing` : 'pass'}`);
    for (const finding of found) console.log(`  - ${describe(finding, subject.duration)}`);
    for (const [key, [low, high, a, b]] of ranges) console.log(`    ${key.padEnd(24)} ${number(low).padStart(6)} @${a.toFixed(2)}  to ${number(high).padStart(6)} @${b.toFixed(2)}`);
  }
  console.log(`\n${chosen.length - failing} of ${chosen.length} pass`);
  if (failing) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
