#!/usr/bin/env node
/**
 * 本地打 iOS 包（不依赖 EAS 云端，仅 macOS + Xcode）。
 *
 * 用法：
 *   node ./scripts/dist-ios.mjs           # Archive → .xcarchive
 *   node ./scripts/dist-ios.mjs --clean   # 先清掉 ios/ 再 prebuild
 *
 * 产出：apps/mobile/release/umean-<version>.xcarchive
 * 若要用 Xcode 导出 IPA：打开该 archive，或 Product → Archive 后分发。
 * 真机/正式 IPA 需要 Apple 开发者账号与签名。
 */
import { existsSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { platform } from 'node:os';
import {
  appVersion,
  ensurePrebuild,
  ensureReleaseDir,
  mobileRoot,
  releaseDir,
  run,
} from './lib.mjs';

if (platform() !== 'darwin') {
  console.error('iOS 本地打包只能在 macOS 上执行。');
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
const wantClean = args.has('--clean');

if (wantClean) {
  const iosDir = join(mobileRoot, 'ios');
  if (existsSync(iosDir)) {
    console.log('Removing ios/ …');
    rmSync(iosDir, { recursive: true, force: true });
  }
}

ensurePrebuild('ios');

const iosDir = join(mobileRoot, 'ios');
const workspace = findWorkspace(iosDir);
if (!workspace) {
  console.error('未找到 ios/*.xcworkspace，请检查 expo prebuild 是否成功。');
  process.exit(1);
}

const scheme = workspace.replace(/\.xcworkspace$/, '');
const version = appVersion();
ensureReleaseDir();
const archivePath = join(releaseDir, `umean-${version}.xcarchive`);

if (existsSync(archivePath)) {
  rmSync(archivePath, { recursive: true, force: true });
}

run(
  'xcodebuild',
  [
    '-workspace',
    join(iosDir, workspace),
    '-scheme',
    scheme,
    '-configuration',
    'Release',
    '-destination',
    'generic/platform=iOS',
    '-archivePath',
    archivePath,
    'archive',
    'CODE_SIGNING_ALLOWED=YES',
  ],
  { cwd: iosDir },
);

console.log(`\n✓ Archive → ${archivePath}`);
console.log('下一步（导出 IPA）：');
console.log('  1. 打开 Xcode → Window → Organizer');
console.log('  2. 或：xcodebuild -exportArchive -archivePath ... -exportPath ... -exportOptionsPlist ExportOptions.plist');
console.log('真机安装 / 分发需要配置签名证书。\n');

function findWorkspace(dir) {
  if (!existsSync(dir)) return null;
  return readdirSync(dir).find((n) => n.endsWith('.xcworkspace')) ?? null;
}
