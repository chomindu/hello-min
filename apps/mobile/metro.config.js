const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const packages = path.resolve(config.projectRoot, '../../packages');

// On Windows the workspace links npm makes can point at "c:\" while Metro runs from "C:\".
// Metro compares paths case-sensitively and then cannot follow them, so name the packages directly.
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  '@guide/core': path.join(packages, 'core'),
  '@guide/ui': path.join(packages, 'ui'),
};

module.exports = config;
