import { resolve } from 'node:path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

// 把 workspace 包打进产物，避免 electron-builder 解析 monorepo symlink 失败
const bundleWorkspace = externalizeDepsPlugin({
  exclude: ['@umean-note/shared'],
});

export default defineConfig({
  main: {
    plugins: [bundleWorkspace],
  },
  preload: {
    plugins: [bundleWorkspace],
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
      },
    },
    plugins: [react()],
  },
});
