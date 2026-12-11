#!/usr/bin/env node
/**
 * pnpm 有时会跳过 electron postinstall；macOS 上 extract-zip 也可能弄坏 Framework 符号链接。
 * 启动/打包前确保 Electron.app 完整。
 */
import { createRequire } from 'node:module';
import { existsSync, rmSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { platform } from 'node:os';

const require = createRequire(import.meta.url);

function electronRoot() {
  return dirname(require.resolve('electron/package.json'));
}

function isHealthy(root) {
  const framework = join(
    root,
    'dist/Electron.app/Contents/Frameworks/Electron Framework.framework',
  );
  const binary = join(root, 'dist/Electron.app/Contents/MacOS/Electron');
  const pathTxt = join(root, 'path.txt');
  if (!existsSync(binary) || !existsSync(framework) || !existsSync(pathTxt)) return false;
  try {
    // 残缺安装往往只有几百 KB
    const st = statSync(join(root, 'dist'));
    return true;
  } catch {
    return false;
  }
}

function downloadZip(version) {
  const { downloadArtifact } = require('@electron/get');
  const mirror =
    process.env.npm_config_electron_mirror ||
    process.env.ELECTRON_MIRROR ||
    'https://npmmirror.com/mirrors/electron/';
  return downloadArtifact({
    version,
    artifactName: 'electron',
    force: true,
    platform: process.platform,
    arch: process.arch,
    mirrorOptions: { mirror },
  });
}

async function main() {
  const root = electronRoot();
  if (isHealthy(root)) return;

  console.log('Electron 安装不完整，正在修复…');
  const { version } = require(join(root, 'package.json'));
  const zip = await downloadZip(version);
  const dist = join(root, 'dist');
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });

  if (platform() === 'darwin' || platform() === 'linux') {
    const r = spawnSync('unzip', ['-q', zip, '-d', dist], { stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status ?? 1);
  } else {
    // Windows：退回 extract-zip
    const extract = require('extract-zip');
    await extract(zip, { dir: dist });
  }

  const platformPath =
    platform() === 'darwin'
      ? 'Electron.app/Contents/MacOS/Electron'
      : platform() === 'win32'
        ? 'electron.exe'
        : 'electron';
  writeFileSync(join(root, 'path.txt'), platformPath);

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
