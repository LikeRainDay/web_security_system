# 安全 SDK - JavaScript 版本

## 项目结构

```
sdk-js/
├── src/
│   ├── index.js          # 核心 SDK 代码
│   └── index.d.ts        # TypeScript 类型定义
├── dist/                 # 构建产物（需运行 npm run build）
│   ├── index.js          # UMD 格式
│   └── index.esm.js      # ES 模块格式
├── examples/             # 使用示例
│   └── vanilla.html      # 原生 JS 示例
├── package.json
├── rollup.config.js      # Rollup 配置
└── README.md
```

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 构建

```bash
npm run build
```

将生成：

- `dist/index.js` - UMD 格式（可在浏览器中直接使用）
- `dist/index.esm.js` - ES 模块格式

### 3. 运行示例

使用浏览器打开 `examples/vanilla.html` 查看完整示例。

## 在其他项目中使用

### 方式 1: 作为 NPM 包

```bash
# 在你的项目中安装（本地开发）
npm install file:../sdk-js

# 发布到 npm 后
npm install @safe/security-sdk
```

### 方式 2: 直接复制文件

将 `dist/index.esm.js` 复制到你的项目中，然后导入：

```javascript
import safeSDK from "./path/to/index.esm.js";
```

### 方式 3: CDN 引入（UMD）

```html
<script src="./dist/index.js"></script>
<script>
  window.safeSDK.init({
    /* config */
  });
</script>
```

## 核心特性

- ✅ **框架无关** - 可用于任何 JavaScript 项目
- ✅ **零编译** - 纯 JavaScript，无需 TypeScript 编译
- ✅ **类型安全** - 提供 `.d.ts` 类型定义
- ✅ **多格式支持** - UMD 和 ES 模块
- ✅ **体积小** - 压缩后约 12-15KB

## API

详见 [README.md](./README.md)
