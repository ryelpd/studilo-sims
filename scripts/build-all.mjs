#!/usr/bin/env node
// Build every simulation into ONE static site, so the whole collection deploys
// as a single Cloud Run service:
//
//   dist/index.html          portal listing every sim (from portal/)
//   dist/<sim-id>/...        each sim, built with Vite base "/<sim-id>/"
//
// Usage:
//   node scripts/build-all.mjs                 build all sims (needs each sim's node_modules)
//   node scripts/build-all.mjs --install       npm ci in every sim first (what the Dockerfile runs)
//   node scripts/build-all.mjs --only a,b      build only these sims (keeps the rest of dist/)
//   node scripts/build-all.mjs --skip a,b      build everything except these
//   node scripts/build-all.mjs --jobs 4        sims built in parallel (default: half the CPUs, max 4)
//   node scripts/build-all.mjs --typecheck     run each sim's tsc --noEmit too
//   node scripts/build-all.mjs --portal-only   only regenerate dist/index.html
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'dist');
const { sims } = JSON.parse(fs.readFileSync(path.join(ROOT, 'sims.config.json'), 'utf8'));

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const list = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1].split(',').map((s) => s.trim()).filter(Boolean) : null;
};
const only = list('--only');
const skip = list('--skip') ?? [];
const jobsArg = Number(list('--jobs')?.[0]);
const JOBS = jobsArg > 0 ? jobsArg : Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2)));

for (const id of [...(only ?? []), ...skip]) {
  if (!sims.some((s) => s.id === id)) fail(`Sim tidak dikenal: "${id}" (lihat sims.config.json)`);
}
const targets = flag('--portal-only') ? [] : sims.filter((s) => (only ? only.includes(s.id) : true) && !skip.includes(s.id));

function fail(msg) {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

function run(cmd, args, cwd) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd,
      shell: process.platform === 'win32',
      env: { ...process.env, NODE_OPTIONS: process.env.NODE_OPTIONS ?? '--max-old-space-size=4096' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('error', (e) => resolve({ ok: false, log: log + String(e) }));
    child.on('close', (code) => resolve({ ok: code === 0, log }));
  });
}

async function buildSim(sim) {
  const dir = path.join(ROOT, sim.id);
  const bin = (name) =>
    path.join(dir, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name);
  const t0 = Date.now();

  if (flag('--install')) {
    let r = await run('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], dir);
    // a lockfile that drifted from package.json makes `npm ci` refuse; fall back to install
    if (!r.ok) r = await run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], dir);
    if (!r.ok) return { sim, ok: false, step: 'npm install', log: r.log };
  } else if (!fs.existsSync(bin('vite'))) {
    return { sim, ok: false, step: 'dependencies', log: `node_modules belum ada di ${sim.id}/. Jalankan dengan --install.` };
  }

  if (flag('--typecheck')) {
    const r = await run(bin('tsc'), ['--noEmit', '-p', '.'], dir);
    if (!r.ok) return { sim, ok: false, step: 'typecheck', log: r.log };
  }

  const r = await run(
    bin('vite'),
    ['build', '--base', `/${sim.id}/`, '--outDir', path.join(OUT, sim.id), '--emptyOutDir', '--logLevel', 'warn'],
    dir,
  );
  if (!r.ok) return { sim, ok: false, step: 'vite build', log: r.log };
  return { sim, ok: true, secs: ((Date.now() - t0) / 1000).toFixed(1) };
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderPortal() {
  const thumbs = path.join(ROOT, 'portal', 'thumbs');
  const cards = sims
    .map((s) => {
      const hasThumb = fs.existsSync(path.join(thumbs, `${s.id}.webp`));
      const chips = [s.subject, s.kind, s.grade].filter(Boolean);
      const search = [s.name, s.title, s.subject, s.kind, s.grade, s.id].filter(Boolean).join(' ').toLowerCase();
      return `      <a class="sim" href="./${esc(s.id)}/" data-subject="${esc(s.subject)}" data-search="${esc(search)}">
        <div class="thumb">${
          hasThumb
            ? `<img src="thumbs/${esc(s.id)}.webp" alt="" loading="lazy" width="640" height="458" />`
            : `<span class="thumb-letter">${esc(s.name.slice(0, 1))}</span>`
        }</div>
        <div class="chips">${chips
          .map((c, i) => `<span class="chip${i === 0 ? ` chip-${esc(c.toLowerCase())}` : ''}">${esc(c)}</span>`)
          .join('')}</div>
        <h2>${esc(s.name)}</h2>
        <p>${esc(s.title)}</p>
      </a>`;
    })
    .join('\n');
  const subjects = [...new Set(sims.map((s) => s.subject))];
  const filters = ['Semua', ...subjects]
    .map((s, i) => `<button type="button" class="filter${i === 0 ? ' active' : ''}" data-filter="${esc(s)}">${esc(s)}</button>`)
    .join('');

  const html = fs
    .readFileSync(path.join(ROOT, 'portal', 'index.template.html'), 'utf8')
    .replace('<!--FILTERS-->', filters)
    .replace('<!--SIMS-->', cards)
    .replaceAll('<!--COUNT-->', String(sims.length));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  for (const f of ['favicon.svg']) fs.copyFileSync(path.join(ROOT, 'portal', f), path.join(OUT, f));
  fs.rmSync(path.join(OUT, 'thumbs'), { recursive: true, force: true });
  if (fs.existsSync(thumbs)) fs.cpSync(thumbs, path.join(OUT, 'thumbs'), { recursive: true });
}

// a full build starts from a clean dist/ so removed sims don't linger
if (!only && !flag('--portal-only')) fs.rmSync(OUT, { recursive: true, force: true });

console.log(`Membangun ${targets.length} simulasi (${JOBS} paralel) → dist/`);
const queue = [...targets];
const results = [];
await Promise.all(
  Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
    while (queue.length) {
      const sim = queue.shift();
      const r = await buildSim(sim);
      results.push(r);
      console.log(r.ok ? `  ✓ ${sim.id} (${r.secs}s)` : `  ✗ ${sim.id} — gagal di ${r.step}`);
    }
  }),
);

renderPortal();
console.log('  ✓ portal → dist/index.html');

const failed = results.filter((r) => !r.ok);
if (failed.length) {
  for (const r of failed) console.error(`\n──── ${r.sim.id} (${r.step}) ────\n${r.log.trim().split('\n').slice(-40).join('\n')}`);
  fail(`${failed.length} simulasi gagal: ${failed.map((r) => r.sim.id).join(', ')}`);
}
console.log(`\nSelesai: ${results.length} simulasi + portal di dist/`);
