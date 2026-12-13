const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const sharedSrcRoot = path.resolve(workspaceRoot, 'packages/shared/src');
const appOrigin = path.join(projectRoot, 'package.json');

function shouldPinToApp(moduleName) {
  return (
    moduleName === 'react' ||
    moduleName === 'react-native' ||
    moduleName === '@10play/tentap-editor' ||
    moduleName.startsWith('react/') ||
    moduleName.startsWith('react-native/') ||
    moduleName.startsWith('@10play/tentap-editor/')
  );
}

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Shared uses NodeNext-style `./foo.js` imports that actually point at `.ts` sources.
// Metro does not rewrite those extensions, so map them for workspace TypeScript.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // umean/tentap/toolbar 是包内 tsx。从包目录解析 react 会落到另一份副本。
  if (shouldPinToApp(moduleName)) {
    return context.resolveRequest(
      { ...context, originModulePath: appOrigin },
      moduleName,
      platform,
    );
  }

  if (moduleName.startsWith('.') && moduleName.endsWith('.js')) {
    let origin = context.originModulePath;
    try {
      origin = fs.realpathSync(origin);
    } catch {
      // keep original path
    }
    if (origin.startsWith(sharedSrcRoot + path.sep) || origin === sharedSrcRoot) {
      const withoutJs = path.resolve(path.dirname(origin), moduleName.slice(0, -3));
      for (const ext of ['.ts', '.tsx']) {
        const candidate = withoutJs + ext;
        if (fs.existsSync(candidate)) {
          return { type: 'sourceFile', filePath: candidate };
        }
      }
    }
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
