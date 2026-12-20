// 共通パッケージ（判定エンジン・スキーマ）を Web と共用する
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
const root = path.resolve(__dirname, "../..");
config.watchFolders = [path.join(root, "packages")];
config.resolver.extraNodeModules = {
  "@carescale/core": path.join(root, "packages/core/src"),
  "@carescale/schema": path.join(root, "packages/schema/src"),
};
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules")];
module.exports = config;
