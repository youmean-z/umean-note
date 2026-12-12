#!/usr/bin/env node
/**
 * pnpm 有时会跳过 electron postinstall；macOS 上 extract-zip 也可能弄坏 Framework 符号链接。
 * 启动/打包前确保 Electron.app 完整。
 */
import { createRequire } from 'node:module';
import { existsSync, rmSync, mkdirSync, writeFileSync, lstatSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { platform } from 'node:os';

const require = createRequire(import.meta.url);

function electronRoot() {
  return dirname(require.resolve('electron/package.json'));
}

/** Resolve deps from the electron package (pnpm isolation-safe). */
function requireFromElectron(id) {
  return createRequire(require.resolve('electron/package.json'))(id);
}

function electronMirror() {
  return (
    process.env.npm_config_electron_mirror ||
    process.env.ELECTRON_MIRROR ||
    'https://npmmirror.com/mirrors/electron/'
  );
}

function isHealthy(root) {
  if (platform() === 'darwin') {
    const framework = join(
      root,
      'dist/Electron.app/Contents/Frameworks/Electron Framework.framework',
    );
    const binary = join(root, 'dist/Electron.app/Contents/MacOS/Electron');
    const pathTxt = join(root, 'path.txt');
    if (!existsSync(binary) || !existsSync(framework) || !existsSync(pathTxt)) return false;
    try {
      // Broken installs often flatten symlinks; Versions/Current should be a symlink.
      const current = join(framework, 'Versions/Current');
      return lstatSync(current).isSymbolicLink();
    } catch {
      return false;
    }
  }
  if (platform() === 'win32') {
    return existsSync(join(root, 'dist/electron.exe')) && existsSync(join(root, 'path.txt'));
  }
  return existsSync(join(root, 'dist/electron')) && existsSync(join(root, 'path.txt'));
}

function runOfficialInstall(root) {
  const installJs = join(root, 'install.js');
  if (!existsSync(installJs)) return false;
  const r = spawnSync(process.execPath, [installJs], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      ELECTRON_MIRROR: electronMirror(),
      npm_config_electron_mirror: electronMirror(),
    },
  });
  return r.status === 0 && isHealthy(root);
}

async function downloadZip(version) {
  const { downloadArtifact } = requireFromElectron('@electron/get');
  return downloadArtifact({
    version,
    artifactName: 'electron',
    force: true,
    platform: process.platform,
    arch: process.arch,
    mirrorOptions: { mirror: electronMirror() },
  });
}

async function repairManual(root) {
  const { version } = requireFromElectron('./package.json');
  const zip = await downloadZip(version);
  const dist = join(root, 'dist');
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });

  if (platform() === 'darwin' || platform() === 'linux') {
    const r = spawnSync('unzip', ['-q', zip, '-d', dist], { stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status ?? 1);
  } else {
    const extract = requireFromElectron('extract-zip');
    await extract(zip, { dir: dist });
  }

  const platformPath =
    platform() === 'darwin'
      ? 'Electron.app/Contents/MacOS/Electron'
      : platform() === 'win32'
        ? 'electron.exe'
        : 'electron';
  writeFileSync(join(root, 'path.txt'), platformPath);
}

async function main() {
  const root = electronRoot();
  if (isHealthy(root)) return;

  console.log('Electron 安装不完整，正在修复…');

  if (runOfficialInstall(root)) {
    console.log('Electron 已通过官方 install.js 修复。');
    return;
  }

  console.log('官方安装未完成，改用手动下载…');
  await repairManual(root);

  if (!isHealthy(root)) {
    console.error('Electron 修复失败，请删除 node_modules 后重装。');
    process.exit(1);
  }
  console.log('Electron 已修复。');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
