import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
const tip = process.argv[2] ?? 'HEAD';
const suspicious = [
  ['local path', /(?:\/Users\/|\/home\/(?!runner\/)|\/private\/tmp\/|file:\/\/\/|[A-Za-z]:\\Users\\)/],
  ['private key', /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/],
  ['GitHub credential', /\b(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,})\b/],
  ['API credential', /\b(?:sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}|AKIA[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{35})\b/],
  ['token assignment', /\b(?:password|api[_-]?key|api[_-]?token|secret)\s*[:=]\s*["'][a-z0-9_+/=-]{18,}["']/i],
  ['email address', /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
];
const allowedBinaries = new Set(['public/icon-192.png','public/icon-512.png']);
const failures = new Set();
const seen = new Set();
for (const commit of git('rev-list',tip).split('\n').filter(Boolean)) {
  for (const line of git('ls-tree','-r',commit).split('\n')) {
    const match = /^\d+ blob ([a-f0-9]{40})\t(.+)$/.exec(line);
    if (!match) continue;
    const [,blob,path] = match;
    if (/(?:^|\/)(?:node_modules|dist|test-results|\.pnpm-store|\.env(?:\.|$)|\.dev\.vars(?:\.|$)|\.wrangler)(?:\/|$)/.test(path) ||
        /\.(?:bundle|zip|tgz|pem|p12|key|jpe?g|gif|mp4|webp)$/i.test(path)) failures.add(`${path}: excluded artifact`);
    const key = `${path}:${blob}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const contents = execFileSync('git',['cat-file','blob',blob],{maxBuffer:4*1024*1024});
    if (allowedBinaries.has(path)) {
      if (contents.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') failures.add(`${path}: invalid PNG`);
      continue;
    }
    if (contents.includes(0)) { failures.add(`${path}: unapproved binary`); continue; }
    const lines = contents.toString('utf8').split('\n');
    for (const [i,line] of lines.entries()) {
      for (const [name,pattern] of suspicious) {
        if (pattern.test(line) && path !== 'scripts/audit-public.mjs') failures.add(`${path}:${i+1} ${name}`);
      }
    }
  }
}
const metadata = git('log','--format=%ae%n%ce',tip).split('\n');
if (metadata.some(email => email !== 'mobility@localhost' && email !== 'noreply@github.com' && !/@users\.noreply\.github\.com$/.test(email))) {
  failures.add('Git author or committer privacy requires review.');
}
if (failures.size) throw new Error('Public repository audit requires review:\n'+[...failures].join('\n'));
console.log(`Public repository audit passed for ${seen.size} unique tracked path/blob pairs in main history.`);
