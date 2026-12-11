#!/usr/bin/env node
/**
 * Windows 打包：
 * - 在 Windows 上：打 NSIS 安装包 + zip
 * - 在 macOS/Linux 上：只打 zip（NSIS 的 makensis 在 Apple Silicon 无 Rosetta 时不可用）
 */
import { spawnSync } from 'node:child_process';
import { platform } from 'node:os';

const isWin = platform() === 'win32';
const targets = isWin ? ['--win', 'nsis', 'zip'] : ['--win', 'zip'];

console.log(
  isWin
    ? 'Building Windows NSIS setup + zip…'
    : 'Building umean Windows zip only (run on Windows for NSIS .exe setup)…',
);

const r = spawnSync(
  'electron-builder',
  [...targets, '--x64', '--config', 'electron-builder.yml'],
  { stdio: 'inherit', shell: true },
);

process.exit(r.status ?? 1);
