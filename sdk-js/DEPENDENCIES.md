# SDK 依赖说明

## ✅ 内置依赖

SDK 已经**内置了以下依赖**，用户安装 SDK 后无需额外安装：

### @fingerprintjs/fingerprintjs

- **版本**: ^4.5.1
- **用途**: 生成浏览器唯一指纹
- **体积**: ~30KB (gzipped)
- **打包方式**: 直接打包进 SDK

**为什么内置？**

1. ✅ **开箱即用** - 用户无需额外安装依赖
2. ✅ **版本统一** - 避免版本冲突
3. ✅ **简化配置** - 一个包搞定所有功能

## 📦 最终产物大小

构建后的 SDK 包含 FingerprintJS：

- **UMD 版本** (`dist/index.js`): ~45KB (gzipped)
- **ESM 版本** (`dist/index.esm.js`): ~42KB (gzipped)

## 🚀 用户使用

### 安装

```bash
npm install @safe/security-sdk
```

**就这样！** 不需要额外安装 FingerprintJS。

### 使用

```javascript
import safeSDK from "@safe/security-sdk";

// 自动使用内置的 FingerprintJS
await safeSDK.init({
  apiBaseUrl: "https://api.example.com",
});

// SDK 内部会调用 FingerprintJS 获取浏览器指纹
```

## 🔧 构建配置

### Rollup 配置

```javascript
// rollup.config.js
export default {
  input: "src/index.js",
  plugins: [
    resolve(), // 解析 node_modules 中的包
    commonjs(), // 转换 CommonJS 为 ES6
  ],
  // 注意：没有 external，FingerprintJS 会被打包进来
};
```

### 为什么不用 peerDependencies？

❌ **不推荐**:

```json
{
  "peerDependencies": {
    "@fingerprintjs/fingerprintjs": "^4.5.1"
  }
}
```

**原因**:

- 增加用户负担（需要手动安装）
- 可能导致版本不兼容
- 不符合"开箱即用"的设计理念

✅ **推荐**（当前做法）:

```json
{
  "dependencies": {
    "@fingerprintjs/fingerprintjs": "^4.5.1"
  }
}
```

## 📊 Tree-Shaking

现代打包工具（Vite、Webpack 5+）会自动进行 Tree-Shaking：

```javascript
// 即使你不使用 FingerprintJS（提供自定义指纹）
safeSDK.init({
  apiBaseUrl: "...",
  customFingerprint: "my-custom-id", // 假设支持
});

// 未使用的 FingerprintJS 代码会被优化掉（未来支持）
```

## 🔄 对比其他方案

### 方案 1: 完全内置（当前）

```
用户安装: npm install @safe/security-sdk
SDK 大小: 42-45KB
优点: 开箱即用，简单
缺点: 体积稍大
```

### 方案 2: Peer Dependency

```
用户安装:
  npm install @safe/security-sdk
  npm install @fingerprintjs/fingerprintjs
SDK 大小: 12-15KB (不含 FingerprintJS)
优点: SDK 体积小
缺点: 用户操作复杂，可能版本冲突
```

### 方案 3: 可选依赖

```
用户安装: npm install @safe/security-sdk
可选安装: npm install @fingerprintjs/fingerprintjs
SDK 大小: 12-15KB (基础) + 30KB (可选)
优点: 灵活
缺点: 复杂，体验不一致
```

**我们选择方案 1**，因为：

- ✅ 用户体验最佳
- ✅ 配置最简单
- ✅ 体积增加可接受（~30KB）

## 💡 未来优化

可考虑提供两个版本：

1. **Full 版** (默认): 包含 FingerprintJS

   ```bash
   npm install @safe/security-sdk
   ```

2. **Lite 版**: 不包含 FingerprintJS，需用户提供指纹
   ```bash
   npm install @safe/security-sdk-lite
   ```

但目前**仅提供 Full 版**，简单实用。
