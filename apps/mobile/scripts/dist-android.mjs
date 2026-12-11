#!/usr/bin/env node
/**
 * 本地打 Android 安装包（不依赖 EAS 云端）。
 *
 * 用法：
 *   node ./scripts/dist-android.mjs           # release APK
 *   node ./scripts/dist-android.mjs --debug   # debug APK（更容易直接安装）
 *   node ./scripts/dist-android.mjs --aab     # release AAB（上架用）
 *   node ./scripts/dist-android.mjs --clean   # 先清掉 android/ 再 prebuild
 *
 * 需要：JDK 17+、Android SDK（ANDROID_HOME）
 */
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { platform } from 'node:os';
import {
  appVersion,
  copyArtifact,
  ensurePrebuild,
  findFirstFile,
  mobileRoot,
  releaseDir,
  run,
} from './lib.mjs';

const args = new Set(process.argv.slice(2));
const wantDebug = args.has('--debug');
const wantAab = args.has('--aab');
const wantClean = args.has('--clean');

if (wantDebug && wantAab) {
  console.error('不能同时使用 --debug 和 --aab');
  process.exit(1);
}

if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT) {
  console.warn(
    '警告：未检测到 ANDROID_HOME / ANDROID_SDK_ROOT，Gradle 可能失败。请先安装 Android Studio 并配置 SDK。',
  );
}

if (wantClean) {
  const androidDir = join(mobileRoot, 'android');
  if (existsSync(androidDir)) {
    console.log('Removing android/ …');
    rmSync(androidDir, { recursive: true, force: true });
  }
}

ensurePrebuild('android');

const androidDir = join(mobileRoot, 'android');
const gradlew = platform() === 'win32' ? 'gradlew.bat' : './gradlew';
const task = wantAab ? 'bundleRelease' : wantDebug ? 'assembleDebug' : 'assembleRelease';

run(gradlew, [task, '--no-daemon'], { cwd: androidDir, shell: true });

const version = appVersion();
const candidates = wantAab
  ? [
      join(androidDir, 'app/build/outputs/bundle/release/app-release.aab'),
      findFirstFile(join(androidDir, 'app/build/outputs/bundle/release'), (n) => n.endsWith('.aab')),
    ]
  : wantDebug
    ? [
        join(androidDir, 'app/build/outputs/apk/debug/app-debug.apk'),
        findFirstFile(join(androidDir, 'app/build/outputs/apk/debug'), (n) => n.endsWith('.apk')),
      ]
    : [
        join(androidDir, 'app/build/outputs/apk/release/app-release.apk'),
        findFirstFile(join(androidDir, 'app/build/outputs/apk/release'), (n) => n.endsWith('.apk')),
      ];

const src = candidates.find((p) => p && existsSync(p)) ?? null;
const destName = wantAab
  ? `umean-${version}-android.aab`
  : wantDebug
    ? `umean-${version}-android-debug.apk`
    : `umean-${version}-android.apk`;

if (!src) {
  console.error('未找到构建产物，请检查 Gradle 输出目录。');
  process.exit(1);
}

copyArtifact(src, destName);
console.log(`Android 打包完成。目录：${releaseDir}`);
if (!wantDebug && !wantAab) {
  console.log('提示：若 release 因缺少签名失败，可改用：pnpm run dist:android:debug');
  console.log('正式上架请配置 keystore（见 Expo local app production 文档）。');
}
