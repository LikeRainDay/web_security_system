# 安全 SDK - 纯 JavaScript 版本

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

框架无关的 Web 安全 SDK，提供浏览器指纹识别、用户行为追踪和 WebAssembly 加密签名功能。

## ✨ 特性

- 🚀 **框架无关** - 可用于 Vue、React、Svelte、Angular 等任何框架
- 📦 **零依赖核心** - 除 FingerprintJS 外无其他运行时依赖
- 🔐 **WebAssembly 加密** - 高性能签名算法
- 👆 **行为追踪** - 自动监控鼠标、滚动等用户行为
- 💓 **心跳机制** - 检测真实用户活跃状态
- 🛡️ **反调试** - 可选的开发者工具检测

## 📦 安装

### NPM

```bash
npm install @safe/security-sdk
```

> 📌 **注意**: FingerprintJS 已内置在 SDK 中，无需单独安装！

### CDN

```html
<script src="https://unpkg.com/@safe/security-sdk@1.0.0/dist/index.js"></script>
```

## 🚀 快速开始

### ES6 模块

```javascript
import safeSDK from "@safe/security-sdk";

// 初始化 SDK
await safeSDK.init({
  apiBaseUrl: "https://api.example.com",
  heartbeatInterval: 3000,
  debug: true,
});

// 获取安全请求头
const headers = safeSDK.getSecurityHeaders();

// 发送请求
fetch("/api/data", {
  headers: {
    ...headers,
    "Content-Type": "application/json",
  },
});
```

### UMD (浏览器)

```html
<script src="https://unpkg.com/@safe/security-sdk@1.0.0/dist/index.js"></script>
<script>
  // 使用全局变量
  window.safeSDK
    .init({
      apiBaseUrl: "https://api.example.com",
    })
    .then((result) => {
      console.log("SDK 初始化成功:", result);
    });
</script>
```

## 📖 API 文档

### 初始化

```javascript
safeSDK.init(config);
```

**参数**:

- `config.apiBaseUrl` (string, 必需) - API 基础 URL
- `config.heartbeatInterval` (number, 默认 3000) - 心跳间隔（毫秒）
- `config.enableAntiDebug` (boolean, 默认 false) - 是否启用反调试
- `config.debug` (boolean, 默认 false) - 调试模式
- `config.wasmPath` (string, 可选) - WebAssembly 模块路径

**返回**: Promise<{fingerprint, pageId, success}>

### 获取安全头

```javascript
const headers = safeSDK.getSecurityHeaders();
```

**返回**:

```javascript
{
  'X-Behavior-Token': 'xxx',
  'X-Seq': '1',
  'X-Page-ID': 'xxx',
  'X-Fingerprint': 'xxx',
  'X-Timestamp': '1704672000000'
}
```

### 手动签名

```javascript
const behaviorData = safeSDK.getCurrentBehaviorData();
const token = safeSDK.signBehavior(behaviorData);
```

### 销毁 SDK

```javascript
safeSDK.destroy();
```

## 🔧 集成示例

### Vue 3

```javascript
// main.js
import { createApp } from "vue";
import safeSDK from "@safe/security-sdk";
import App from "./App.vue";

await safeSDK.init({
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
});

createApp(App).mount("#app");
```

```javascript
// api.js
import axios from "axios";
import safeSDK from "@safe/security-sdk";

const api = axios.create({
  baseURL: "https://api.example.com",
});

api.interceptors.request.use((config) => {
  const headers = safeSDK.getSecurityHeaders();
  config.headers = { ...config.headers, ...headers };
  return config;
});

export default api;
```

### React

```javascript
// App.jsx
import { useEffect } from "react";
import safeSDK from "@safe/security-sdk";

function App() {
  useEffect(() => {
    safeSDK
      .init({
        apiBaseUrl: process.env.REACT_APP_API_URL,
        debug: process.env.NODE_ENV === "development",
      })
      .then((result) => {
        console.log("SDK ready:", result);
      });

    return () => safeSDK.destroy();
  }, []);

  return <div>App</div>;
}
```

### Vanilla JS

```html
<!DOCTYPE html>
<html>
  <head>
    <script type="module">
      import safeSDK from "./sdk-js/dist/index.esm.js";

      await safeSDK.init({
        apiBaseUrl: "http://localhost:8080",
        debug: true,
      });

      // 使用 fetch
      async function fetchData() {
        const headers = safeSDK.getSecurityHeaders();

        const response = await fetch("/api/data", {
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
        });

        return response.json();
      }

      document.querySelector("#fetch-btn").onclick = fetchData;
    </script>
  </head>
  <body>
    <button id="fetch-btn">获取数据</button>
  </body>
</html>
```

## 🏗️ 构建

```bash
# 安装依赖
npm install

# 构建
npm run build

# 开发模式（监听文件变化）
npm run dev
```

构建产物：

- `dist/index.js` - UMD 格式（浏览器）
- `dist/index.esm.js` - ES 模块格式

## 📝 TypeScript 支持

虽然 SDK 本身是纯 JavaScript，但提供了类型定义文件：

```typescript
import safeSDK, { SafeSecuritySDK } from "@safe/security-sdk";

// 使用类型
const sdk: SafeSecuritySDK = safeSDK;
```

## 🔒 安全性

- ✅ 签名密钥存储在内存，刷新后失效
- ✅ 序列号严格递增，防止重放攻击
- ✅ WebAssembly 代码难以逆向
- ✅ 常量时间比较防止时序攻击
- ✅ 可选的反调试功能

## 📊 体积

- UMD 构建: ~15KB (gzip)
- ES 模块: ~12KB (gzip)
- WebAssembly: 111KB

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT
