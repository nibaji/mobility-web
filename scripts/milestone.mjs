import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

import { checkReleaseMetadata, nextReleaseId, read, releaseLink, root, upcomingHeading } from './release-version.mjs';

const canonicalRemote = 'https://github.com/nibaji/mobility-web.git';
const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const audit = (ref) => execFileSync('node',['scripts/audit-public.mjs',ref],{cwd:root,stdio:'inherit'});
const write = (path,contents) => writeFileSync(new URL(path,root),contents);
const args = process.argv.slice(2);
const local = args.includes('--prepare-only');
const dry = args.includes('--dry-run');
if (args.some(arg => arg !== '--dry-run' && arg !== '--prepare-only')) throw new Error('Use --dry-run or --prepare-only.');

const pushRemote = git('remote','get-url','--push','origin');
const fetchRemote = git('remote','get-url','origin');
if (pushRemote !== canonicalRemote || fetchRemote !== canonicalRemote) throw new Error('Set origin to the approved Mobility repository.');
if (git('branch','--show-current') !== 'main') throw new Error('Create milestones from main.');
if (git('status','--porcelain=v1','--untracked-files=all')) throw new Error('Commit reviewed changes before creating a milestone.');

let remoteTags = [];
if (!local) {
  git('fetch','--prune','--no-tags','origin');
  const advertised = git('ls-remote','--heads','origin','refs/heads/main');
  if (advertised) {
    const [remoteHead] = advertised.split(/\s/);
    git('merge-base','--is-ancestor',remoteHead,'HEAD');
  }
  remoteTags = git('ls-remote','--tags','--refs','origin').split('\n').map(line => line.split('refs/tags/')[1]).filter(Boolean);
}
const localTags = git('tag','--list').split('\n').filter(Boolean);
const previous = readdirSync(new URL('../changelog/',import.meta.url)).filter(file => /^\d/.test(file)).map(file => file.replace(/\.md$/,''));
const current = checkReleaseMetadata();
const id = nextReleaseId([...localTags,...remoteTags,...previous,current]);
const tag = `v${id}`;
const upcomingPath = 'changelog/upcoming.md';
const upcoming = read(upcomingPath);
const [intro,notes,extra] = upcoming.split(`${upcomingHeading}\n`);
if (extra !== undefined || !notes || !/^[-*] \S/m.test(notes)) throw new Error('Add milestone notes in changelog/upcoming.md and commit them first.');
const archive = `changelog/${id}.md`;
if (existsSync(new URL(archive,root))) throw new Error('Milestone notes already exist.');

console.log(`${dry ? 'Would prepare' : 'Preparing'} ${tag} on main${local ? ' locally; remote checks are deferred' : ''}.`);
if (!dry) {
  audit('HEAD');
  const version = JSON.parse(read('release.json'));
  const pkg = JSON.parse(read('package.json'));
  const paths = ['release.json','package.json','CHANGELOG.md',archive,upcomingPath];
  const originals = new Map(paths.filter(path => path !== archive).map(path => [path,read(path)]));
  let committed = false;
  try {
    write('release.json',JSON.stringify({...version,id},null,2)+'\n');
    write('package.json',JSON.stringify({...pkg,version:`${id}.0`},null,2)+'\n');
    write(archive,`# ${id}\n\n${notes.trim()}\n`);
    write(upcomingPath,`${intro}${upcomingHeading}\n`);
    write('CHANGELOG.md',read('CHANGELOG.md').replace('# Changelog\n',`# Changelog\n\n${releaseLink(id)}\n`));
    checkReleaseMetadata(id);
    execFileSync('pnpm',['check'],{cwd:root,stdio:'inherit'});
    if (!local) execFileSync('pnpm',['test:browser'],{cwd:root,stdio:'inherit'});
    git('add','--',...paths);
    // Audit the exact content about to be committed, before any commit or tag exists.
    audit(git('commit-tree',git('write-tree'),'-p','HEAD','-m',`Milestone ${id}`));
    git('commit','-m',`Milestone ${id}`,'--',...paths);
    committed = true;
    git('tag','-a',tag,'-m',`Mobility milestone ${id}`,'HEAD');
    console.log(`${tag} → ${git('rev-parse','HEAD')}`);
    if (!local) {
      git('push','--atomic','origin','HEAD:refs/heads/main',`refs/tags/${tag}:refs/tags/${tag}`);
      console.log(`Pushed main and ${tag}. GitHub Release publication is a separate action.`);
    }
  } catch (error) {
    if (!committed) {
      const { rmSync } = await import('node:fs');
      git('reset','-q','HEAD','--',...paths);
      for (const [path,contents] of originals) write(path,contents);
      rmSync(new URL(archive,root),{force:true});
    } else {
      console.error(`The ${id} milestone commit is local and its notes are in ${archive}. ` +
        `Inspect GitHub, then tag HEAD as ${tag} if missing and run: ` +
        `git push --atomic origin HEAD:refs/heads/main refs/tags/${tag}:refs/tags/${tag}`);
    }
    throw error;
  }
}
