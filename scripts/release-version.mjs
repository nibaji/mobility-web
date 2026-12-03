import { readFileSync } from 'node:fs';

export const timezone = 'Asia/Kolkata';
export const upcomingHeading = '## (next release)';
export const root = new URL('../', import.meta.url);
export const read = (path) => readFileSync(new URL(path,root),'utf8');
export const releaseLink = (id) => `- [${id}](changelog/${id}.md)`;

export function validateReleaseId(id) {
  const match = /^(\d{4})(\d{2})(\d{2})\.([1-9]\d*)$/.exec(id ?? '');
  if (!match) throw new Error('Use a release ID in YYYYMMDD.N format.');
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  const time = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(+time) || time.toISOString().slice(0,10) !== date) throw new Error('The release ID needs a real date.');
  return id;
}

export function nextReleaseId(ids, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const fields = Object.fromEntries(parts.map(({type,value}) => [type,value]));
  const date = fields.year+fields.month+fields.day;
  let sequence = 0n;
  for (const id of ids) {
    const match = /^(?:v|candidate\/)?(\d{8})\.([1-9]\d*)$/.exec(id);
    if (match?.[1] === date && BigInt(match[2]) > sequence) sequence = BigInt(match[2]);
  }
  return `${date}.${sequence+1n}`;
}

export function checkReleaseMetadata(expected, reader = read) {
  const { id, timezone: configured } = JSON.parse(reader('release.json'));
  validateReleaseId(id);
  if ((expected && expected !== id) || configured !== timezone || JSON.parse(reader('package.json')).version !== `${id}.0`) {
    throw new Error('The release ID, timezone and package version disagree.');
  }
  const notes = reader(`changelog/${id}.md`);
  if (!notes.startsWith(`# ${id}\n`) || !/^[-*] \S/m.test(notes) ||
      !reader('CHANGELOG.md').split('\n').includes(releaseLink(id))) {
    throw new Error('The release needs archived and indexed changelog notes.');
  }
  return id;
}

export function compareReleaseIds(a,b) {
  const [dateA, seqA] = validateReleaseId(a).split('.');
  const [dateB, seqB] = validateReleaseId(b).split('.');
  if (dateA !== dateB) return dateA < dateB ? -1 : 1;
  return BigInt(seqA) < BigInt(seqB) ? -1 : BigInt(seqA) > BigInt(seqB) ? 1 : 0;
}
