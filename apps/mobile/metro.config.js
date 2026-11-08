// expo/metro-config detects the pnpm workspace and watches packages/shared.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
