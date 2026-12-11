import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, cpSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const mobileRoot = join(__dirname, '..');
export const releaseDir = join(mobileRoot, 'release');

export function appVersion() {
  const pkg = JSON.parse(readFileSync(join(mobileRoot, 'package.json'), 'utf8'));
  return pkg.version || '0.0.0';
}

export function run(command, args, opts = {}) {
  console.log(`\n> ${command} ${args.join(' ')}\n`);
  const r = spawnSync(command, args, {
    cwd: mobileRoot,
    stdio: 'inherit',
    shell: platform() === 'win32',
    env: process.env,
    ...opts,
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}

export function ensureReleaseDir() {
  mkdirSync(releaseDir, { recursive: true });
}

/** @param {'android' | 'ios' | 'all'} target */
export function ensurePrebuild(target) {
  const needAndroid = target === 'android' || target === 'all';
  const needIos = target === 'ios' || target === 'all';
  const missingAndroid = needAndroid && !existsSync(join(mobileRoot, 'android'));
  const missingIos = needIos && !existsSync(join(mobileRoot, 'ios'));
  if (!missingAndroid && !missingIos) {
    console.log('Native project already present, skip prebuild.');
    return;
  }
  const args = ['exec', 'expo', 'prebuild'];
  if (target !== 'all') {
    args.push('--platform', target);
  }
  run('pnpm', args, {
    env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1' },
  });
}

export function copyArtifact(src, destName) {
  ensureReleaseDir();
  const dest = join(releaseDir, destName);
  cpSync(src, dest);
  console.log(`\n✓ Copied → ${dest}\n`);
  return dest;
}

export function findFirstFile(dir, predicate) {
  if (!existsSync(dir)) return null;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (predicate(name, full)) return full;
  }
  return null;
}
