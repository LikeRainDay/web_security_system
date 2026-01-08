import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";

export default {
  input: "src/index.js",
  output: [
    {
      file: "dist/index.js",
      format: "umd",
      name: "SafeSecuritySDK",
    },
    {
      file: "dist/index.esm.js",
      format: "es",
    },
  ],
  // 不再将 FingerprintJS 标记为 external，让它被打包进 SDK
  plugins: [resolve(), commonjs()],
};
