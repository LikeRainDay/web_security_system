# 网站安全系统 - 技术需求文档

## 目录

1. [项目概述](#项目概述)
2. [核心功能需求](#核心功能需求)
3. [系统架构](#系统架构)
4. [技术栈规范](#技术栈规范)
5. [实现细节](#实现细节)
6. [安全机制](#安全机制)
7. [开发指南](#开发指南)

---

## 项目概述

本项目旨在构建一个**高安全性的 Web 端风控系统**，通过浏览器指纹识别、行为分析和 WebAssembly 混淆等技术，有效防范爬虫、自动化攻击和恶意请求。

### 核心目标

- ✅ 准确识别真实用户与机器行为
- ✅ 防止 API 被爬虫和自动化工具滥用
- ✅ 提高逆向工程难度
- ✅ 实现跨平台（Web/移动端）差异化防护

---

## 核心功能需求

### 1. 浏览器指纹识别

- **技术方案**: 集成 [FingerprintJS](https://github.com/fingerprintjs/fingerprintjs)
- **采集信息**:
  - Canvas 指纹
  - WebGL 指纹
  - AudioContext 指纹
  - 字体列表
  - 屏幕分辨率
  - 时区 & 语言
  - 浏览器插件
  - 硬件信息（CPU 核心数、内存等）

### 2. 用户行为追踪

**时间线要求**:

```
T0: HTML 加载（页面首次渲染）
T1: JS 执行（SDK 初始化）
T2: 产生浏览器指纹（FingerprintJS 完成）
T3: 监听 mousemove / scroll（行为采样器启动）
T4: 触发 IntersectionObserver（视口交互检测）
T5: 请求核心 API /api/v4/feed（携带 behavior_token）
```

**采集的行为数据**:

- 鼠标移动轨迹（采样后的关键点）
- 滚动行为（速度、频率、深度）
- 停留时间（页面级 + 元素级）
- 键盘输入节奏
- 触摸事件（移动端）

### 3. 请求流程

```
[用户打开页面]
   ↓
HTML 请求
   ↓
返回 HTML + JS（含 WebAssembly 模块）
   ↓
JS 初始化
 ├─ 浏览器指纹采集（FingerprintJS）
 ├─ 行为采样器启动（scroll/mousemove/IntersectionObserver）
 ├─ 风控 SDK 初始化（WebAssembly 加载）
   ↓
用户真实操作（滚动 / 移动 / 停留）
   ↓
生成「行为摘要」（序列化 + 压缩）
   ↓
签名 behavior_token（WebAssembly 内部加密）
   ↓
请求核心 API（带 token + 指纹 + seq）
   ↓
服务端校验（Go 后端）
 ├─ 验证 token 签名
 ├─ 检查行为链完整性
 ├─ 匹配指纹历史
 ├─ 风险评分
   ↓
返回响应 / 拒绝请求
```

---

## 系统架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────┐
│                        前端 (Vue 3)                       │
│  ┌──────────────────────────────────────────────────┐   │
│  │          风控 SDK (WebAssembly - Rust)            │   │
│  │  • 指纹生成  • 行为签名  • 加密算法  • 反调试    │   │
│  └──────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────┐   │
│  │              行为采集器 (JavaScript)              │   │
│  │  • 鼠标轨迹  • 滚动监听  • 心跳发送  • seq 管理  │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                            ↓ HTTPS
┌─────────────────────────────────────────────────────────┐
│                     后端 (Golang)                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │                  风控引擎                         │   │
│  │  • Token 校验  • 行为链分析  • 风险评分          │   │
│  └──────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────┐   │
│  │                 会话管理 (Redis)                  │   │
│  │  • 指纹缓存  • seq 追踪  • 心跳记录              │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### 平台差异化

| 平台     | 指纹方案                | 行为特征      | 特殊处理                   |
| -------- | ----------------------- | ------------- | -------------------------- |
| Web      | FingerprintJS + Canvas  | 鼠标 + 滚动   | WebAssembly 混淆           |
| 移动 Web | 简化版指纹 + User-Agent | 触摸 + 陀螺仪 | 检测 WebView 特征          |
| Native   | 设备 ID + 系统指纹      | 传感器数据    | 原生加密（非 WebAssembly） |

---

## 技术栈规范

### 前端技术栈

| 组件      | 技术选型                    | 备注                      |
| --------- | --------------------------- | ------------------------- |
| 框架      | **Vue 3** (Composition API) | 使用 TypeScript           |
| 指纹库    | **FingerprintJS**           | Pro 版本（付费）或开源版  |
| 核心 SDK  | **Rust → WebAssembly**      | 编译为 `.wasm` 文件       |
| 构建工具  | **Vite 5+**                 | 支持 WebAssembly 内联加载 |
| Hash 策略 | 文件名 Hash                 | 防缓存 + 防逆向           |
| 混淆工具  | **wasm-opt** + **terser**   | 压缩 + 优化               |

### 后端技术栈

| 组件     | 技术选型                      | 备注                    |
| -------- | ----------------------------- | ----------------------- |
| 语言     | **Golang 1.21+**              | 高性能 + 并发           |
| Web 框架 | **Gin** 或 **Fiber**          | 推荐 Fiber（性能更高）  |
| 缓存     | **Redis 7.x**                 | 存储会话 + 指纹 + seq   |
| 数据库   | **PostgreSQL** 或 **MongoDB** | 存储风险日志 + 用户画像 |
| 风险评分 | 自研算法 + **规则引擎**       | 可选集成 ML 模型        |

### WebAssembly (Rust) 技术栈

| 组件     | 技术选型                   | 备注                            |
| -------- | -------------------------- | ------------------------------- |
| 语言     | **Rust 1.75+**             | 编译为 `wasm32-unknown-unknown` |
| 构建工具 | **wasm-pack**              | 生成 npm 可用包                 |
| 加密库   | **ring** 或 **RustCrypto** | HMAC-SHA256 签名                |
| 压缩     | **wasm-opt** (Binaryen)    | 减小体积 + 代码混淆             |
| 版本管理 | 构建时生成 Hash            | `sdk-{hash}.wasm`               |

---

## 技术栈规范

### 1. 前端 (Vue 3)

#### 项目结构

```
src/
├── components/         # Vue 组件
├── sdk/
│   ├── wasm/          # WebAssembly 模块
│   │   ├── behavior.wasm
│   │   ├── fingerprint.wasm
│   │   └── crypto.wasm
│   ├── tracker.ts     # 行为采集器
│   ├── session.ts     # 会话管理
│   └── index.ts       # SDK 入口
├── utils/
└── main.ts
```

#### 关键实现

**WebAssembly 加载器** (`src/sdk/index.ts`)

```typescript
import init, {
  sign_behavior,
  generate_fingerprint,
} from "./wasm/behavior.wasm";

let wasmReady = false;

export async function initSDK() {
  await init(); // 加载 WebAssembly 模块
  wasmReady = true;

  // 初始化指纹
  const fingerprint = generate_fingerprint();

  // 启动行为采集
  startBehaviorTracking();

  return fingerprint;
}
```

**行为采集器** (`src/sdk/tracker.ts`)

```typescript
interface BehaviorContext {
  pageId: string;
  seq: number;
  lastScrollTs: number;
  lastMouseTs: number;
}

const ctx: BehaviorContext = {
  pageId: crypto.randomUUID(),
  seq: 0,
  lastScrollTs: 0,
  lastMouseTs: 0,
};

// 滚动监听
document.addEventListener("scroll", () => {
  ctx.lastScrollTs = Date.now();
});

// 鼠标移动监听（采样）
let mouseThrottle = 0;
document.addEventListener("mousemove", () => {
  if (Date.now() - mouseThrottle < 100) return; // 100ms 采样
  ctx.lastMouseTs = Date.now();
  mouseThrottle = Date.now();
});

// 心跳发送
setInterval(() => {
  sendHeartbeat();
}, 3000);

// API 请求拦截
export function signRequest(url: string, body: any) {
  ctx.seq++;

  const behaviorData = {
    seq: ctx.seq,
    pageId: ctx.pageId,
    lastScroll: Date.now() - ctx.lastScrollTs,
    lastMouse: Date.now() - ctx.lastMouseTs,
  };

  // 调用 WebAssembly 签名函数
  const token = sign_behavior(JSON.stringify(behaviorData));

  return {
    headers: {
      "X-Behavior-Token": token,
      "X-Seq": ctx.seq.toString(),
      "X-Page-Id": ctx.pageId,
    },
  };
}
```

#### Vite 配置 (支持 WebAssembly)

```javascript
// vite.config.ts
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import wasm from "vite-plugin-wasm";
import topLevelAwait from "vite-plugin-top-level-await";

export default defineConfig({
  plugins: [vue(), wasm(), topLevelAwait()],
  build: {
    rollupOptions: {
      output: {
        // WebAssembly 文件名 Hash
        assetFileNames: (assetInfo) => {
          if (assetInfo.name.endsWith(".wasm")) {
            return "assets/[name]-[hash][extname]";
          }
          return "assets/[name]-[hash][extname]";
        },
      },
    },
  },
});
```

### 2. WebAssembly 模块 (Rust)

#### 项目结构

```
wasm-sdk/
├── Cargo.toml
├── src/
│   ├── lib.rs          # 主入口
│   ├── fingerprint.rs  # 指纹生成
│   ├── behavior.rs     # 行为签名
│   └── crypto.rs       # 加密算法
└── build.sh
```

#### Cargo.toml

```toml
[package]
name = "behavior-sdk"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib"]

[dependencies]
wasm-bindgen = "0.2"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
sha2 = "0.10"
hex = "0.4"
getrandom = { version = "0.2", features = ["js"] }

[profile.release]
opt-level = "z"     # 优化体积
lto = true          # 链接时优化
codegen-units = 1   # 单一编译单元
```

#### 核心代码 (`src/lib.rs`)

```rust
use wasm_bindgen::prelude::*;
use sha2::{Sha256, Digest};
use serde::{Serialize, Deserialize};

#[derive(Serialize, Deserialize)]
struct BehaviorData {
    seq: u32,
    page_id: String,
    last_scroll: u64,
    last_mouse: u64,
}

#[wasm_bindgen]
pub fn sign_behavior(data_json: &str) -> String {
    let data: BehaviorData = serde_json::from_str(data_json).unwrap();

    // 构造签名原文
    let plain_text = format!(
        "{}|{}|{}|{}",
        data.seq, data.page_id, data.last_scroll, data.last_mouse
    );

    // HMAC-SHA256 签名（密钥硬编码在 WASM 中）
    let secret = "YOUR_SECRET_KEY_HERE"; // ⚠️ 实际项目中从服务端获取
    let mut hasher = Sha256::new();
    hasher.update(format!("{}{}", plain_text, secret));

    hex::encode(hasher.finalize())
}

#[wasm_bindgen]
pub fn generate_fingerprint() -> String {
    // 简化示例，实际使用 FingerprintJS
    let timestamp = js_sys::Date::now();
    format!("fp_{}", timestamp as u64)
}
```

#### 构建脚本 (`build.sh`)

```bash
#!/bin/bash

# 构建 WebAssembly
wasm-pack build --target web --release

# 优化体积
wasm-opt -Oz -o pkg/behavior_sdk_bg_opt.wasm pkg/behavior_sdk_bg.wasm

# 移动到 Vue 项目
cp pkg/behavior_sdk_bg_opt.wasm ../frontend/src/sdk/wasm/behavior.wasm
cp pkg/behavior_sdk.js ../frontend/src/sdk/wasm/behavior.js

echo "✅ WebAssembly 构建完成"
```

### 3. 后端 (Golang)

#### 项目结构

```
backend/
├── main.go
├── middleware/
│   └── behavior_check.go  # 行为校验中间件
├── service/
│   ├── risk_engine.go     # 风险评分
│   └── session.go         # 会话管理
└── model/
    └── behavior.go
```

#### 行为校验中间件 (`middleware/behavior_check.go`)

```go
package middleware

import (
    "crypto/sha256"
    "encoding/hex"
    "fmt"
    "strconv"
    "time"

    "github.com/gin-gonic/gin"
    "github.com/go-redis/redis/v8"
)

type BehaviorCheck struct {
    redis *redis.Client
}

func (b *BehaviorCheck) Verify() gin.HandlerFunc {
    return func(c *gin.Context) {
        token := c.GetHeader("X-Behavior-Token")
        seqStr := c.GetHeader("X-Seq")
        pageID := c.GetHeader("X-Page-ID")

        if token == "" || seqStr == "" || pageID == "" {
            c.JSON(403, gin.H{"error": "missing security headers"})
            c.Abort()
            return
        }

        seq, _ := strconv.Atoi(seqStr)

        // 1. 检查 seq 连续性
        lastSeq, _ := b.redis.Get(c, fmt.Sprintf("seq:%s", pageID)).Int()
        if seq != lastSeq + 1 {
            c.JSON(403, gin.H{"error": "invalid sequence"})
            c.Abort()
            return
        }

        // 2. 检查心跳时间
        lastHB, _ := b.redis.Get(c, fmt.Sprintf("hb:%s", pageID)).Int64()
        if time.Now().Unix() - lastHB > 5 {
            c.JSON(403, gin.H{"error": "heartbeat timeout"})
            c.Abort()
            return
        }

        // 3. 验证 token 签名（需要解密 WASM 传来的数据）
        // ... 省略签名验证逻辑 ...

        // 更新状态
        b.redis.Set(c, fmt.Sprintf("seq:%s", pageID), seq, 10*time.Minute)

        c.Next()
    }
}
```

#### 风险评分引擎 (`service/risk_engine.go`)

```go
package service

type RiskScore struct {
    Score       int
    Risk        string
    Reason      []string
}

func CalculateRisk(
    fingerprint string,
    seq int,
    lastScroll int64,
    lastMouse int64,
) RiskScore {
    score := 0
    reasons := []string{}

    // 规则 1: 鼠标/滚动行为异常
    if lastScroll > 60000 || lastMouse > 60000 {
        score += 30
        reasons = append(reasons, "长时间无交互")
    }

    // 规则 2: seq 跳跃过快
    if seq > 100 {
        score += 20
        reasons = append(reasons, "请求频率异常")
    }

    // 规则 3: 指纹黑名单
    if isBlacklistedFingerprint(fingerprint) {
        score += 50
        reasons = append(reasons, "指纹在黑名单中")
    }

    risk := "low"
    if score >= 50 {
        risk = "high"
    } else if score >= 30 {
        risk = "medium"
    }

    return RiskScore{
        Score:  score,
        Risk:   risk,
        Reason: reasons,
    }
}
```

---

5. 我的前端此处逻辑最好只使用 js 处理,这样屏蔽了框架的不同.(单独的作为依赖能力)

这个问题问得**非常专业**，而且你已经抓住了核心：

> **行为链不是“服务端凭空想象的”，
> 它必须来自前端的真实运行状态。**

我先给你一个**结论版**，再一步步拆细节。

---

# 一句话结论（先吃下这句）

> **前端并不会“存完整行为链”，
> 而是：
> 用「浏览器天然状态 + 极少量内存态数据」
> 让服务端“推导出”一条完整行为链**

👉 **行为链主要存储在服务端，前端只是不断“证明自己还活着”**

---

# 二、一个常见误解（先纠正）

❌ 错误理解：

> 前端维护一个数组，把用户行为全部记下来

❌ 错误做法：

- localStorage
- indexedDB
- cookie 存行为

📌 **真实系统绝对不会这么做**（可伪造、可重放）

---

# 三、真实世界的前端做法（核心）

## 前端只做三件事

```
1️⃣ 证明：我确实跑在浏览器 JS 里
2️⃣ 证明：我是在这个页面上下文
3️⃣ 证明：我“刚刚”做过某些动作
```

**不存历史，只发“当下状态”**

---

# 四、前端到底“存什么”？存在哪里？

## 1️⃣ 会话级上下文（内存态）

```js
const sessionContext = {
  pageId,
  runtimeKey,
  lastHbTs,
  seq,
};
```

📍 **存储位置**

- JS 内存（闭包 / module scope）
- 刷新即丢
- 无法被 curl 拿到

---

## 2️⃣ 行为序列号（最重要）

```js
let seq = 0;

function nextSeq() {
  return ++seq;
}
```

每次请求：

```js
fetch("/api/list", {
  headers: {
    "x-seq": nextSeq(),
  },
});
```

📌 **意义**

- 防跳步
- 防乱序
- 防重放

服务端：

```pseudo
assert seq == last_seq + 1
```

curl 很难稳定伪造。

---

## 3️⃣ 心跳（证明 JS 还在跑）

```js
setInterval(() => {
  fetch("/api/hb", {
    headers: {
      "x-page-id": pageId,
      "x-seq": nextSeq(),
    },
  });
}, 3000);
```

📌 不是为了“记录行为”，而是：

> **证明 JS 没死**

---

## 4️⃣ 行为事件（轻量）

```js
document.addEventListener("scroll", () => {
  lastScrollTs = Date.now();
});
```

并不是每次都发，而是：

- 定期汇总
- 或在业务请求中顺带带上

```js
headers["x-last-scroll"] = Date.now() - lastScrollTs;
```

---

# 五、行为链“其实是服务端的推理结果”

### 服务端维护的是真正的行为链

```json
{
  "session": "abc",
  "page": "p123",
  "last_seq": 12,
  "last_hb": 1700000010,
  "events": ["init", "hb", "api", "api"]
}
```

前端每次请求只是：

> “我现在在第 13 步”

---

# 六、为什么前端不存行为链？

### 1️⃣ 存了也没用（可伪造）

- localStorage：随便改
- cookie：随便带
- 请求体：随便写

---

### 2️⃣ 安全的关键是「顺序 + 时序」

```text
不是：
有没有 scroll

而是：
scroll → api → hb 的顺序是否合理
```

---

# 七、一个最小可用设计（你可以直接用）

## 前端

```js
const ctx = {
  pageId,
  seq: 0,
};

function sign(headers, body) {
  headers["x-seq"] = ++ctx.seq;
  headers["x-ts"] = Date.now();
}
```

## 服务端

```pseudo
on request:
  assert ts > last_ts
  assert seq == last_seq + 1
  assert now - last_hb < 5s
```

---

# 八、这套机制为什么 curl 很难伪造？

curl 必须：

1. 知道当前 seq
2. 知道 last_hb 时间
3. 按正确时间间隔发送
4. 不跳号
5. 不抢跑

而这些信息：

- 不在 cookie
- 不在 header 明文
- 不在任何持久存储
- 只在 JS 内存 + 服务端状态里

👉 **curl 没法“接管状态机”**

---

# 九、真实系统里行为链的“强度分级”

| 级别                     | 用途   |
| ------------------------ | ------ |
| seq + ts                 | 基础   |
| hb + seq                 | 中等   |
| 行为 + hb + seq          | 强     |
| 行为 + cursor + DOM 状态 | 非常强 |

知乎 / 小红书 ≈ 中强
金融 / 票务 ≈ 强

---

## 安全机制

### 1. 行为链验证原理

#### 核心思想

> **前端并不会"存完整行为链"，而是用「浏览器天然状态 + 极少量内存态数据」让服务端"推导出"一条完整行为链**

👉 **行为链主要存储在服务端，前端只是不断"证明自己还活着"**

#### 常见误解 ❌

**错误理解**:

- 前端维护一个数组，把用户行为全部记下来

**错误做法**:

- 使用 localStorage 存储行为
- 使用 indexedDB 存储行为
- 使用 cookie 存储行为

📌 **真实系统绝对不会这么做**（可伪造、可重放）

#### 前端只做三件事 ✅

```
1️⃣ 证明：我确实跑在浏览器 JS 里
2️⃣ 证明：我是在这个页面上下文
3️⃣ 证明：我"刚刚"做过某些动作
```

**不存历史，只发"当下状态"**

### 2. 前端存储策略

#### 会话级上下文（内存态）

```javascript
const sessionContext = {
  pageId, // 页面唯一标识
  runtimeKey, // 运行时密钥
  lastHbTs, // 最后心跳时间
  seq, // 请求序列号
};
```

📍 **存储位置**:

- JS 内存（闭包 / module scope）
- 刷新即丢
- 无法被 curl 拿到

#### 行为序列号（最重要）

```javascript
let seq = 0;

function nextSeq() {
  return ++seq;
}

// 每次请求
fetch("/api/list", {
  headers: {
    "x-seq": nextSeq(),
  },
});
```

📌 **意义**:

- 防跳步
- 防乱序
- 防重放

服务端验证:

```pseudo
assert seq == last_seq + 1
```

curl 很难稳定伪造。

#### 心跳机制（证明 JS 还在跑）

```javascript
setInterval(() => {
  fetch("/api/hb", {
    headers: {
      "x-page-id": pageId,
      "x-seq": nextSeq(),
    },
  });
}, 3000);
```

📌 不是为了"记录行为"，而是：

> **证明 JS 没死**

#### 行为事件（轻量）

```javascript
document.addEventListener("scroll", () => {
  lastScrollTs = Date.now();
});
```

并不是每次都发，而是：

- 定期汇总
- 或在业务请求中顺带带上

```javascript
headers["x-last-scroll"] = Date.now() - lastScrollTs;
```

### 3. 服务端行为链推理

服务端维护的是真正的行为链:

```json
{
  "session": "abc",
  "page": "p123",
  "last_seq": 12,
  "last_hb": 1700000010,
  "events": ["init", "hb", "api", "api"]
}
```

前端每次请求只是：

> "我现在在第 13 步"

### 4. 为什么前端不存行为链？

#### 存了也没用（可伪造）

- localStorage：随便改
- cookie：随便带
- 请求体：随便写

#### 安全的关键是「顺序 + 时序」

```
不是：有没有 scroll

而是：scroll → api → hb 的顺序是否合理
```

### 5. 最小可用设计

#### 前端

```javascript
const ctx = {
  pageId,
  seq: 0,
};

function sign(headers, body) {
  headers["x-seq"] = ++ctx.seq;
  headers["x-ts"] = Date.now();
}
```

#### 服务端

```pseudo
on request:
  assert ts > last_ts
  assert seq == last_seq + 1
  assert now - last_hb < 5s
```

### 6. 为什么 curl 很难伪造？

curl 必须：

1. 知道当前 seq
2. 知道 last_hb 时间
3. 按正确时间间隔发送
4. 不跳号
5. 不抢跑

而这些信息：

- 不在 cookie
- 不在 header 明文
- 不在任何持久存储
- 只在 JS 内存 + 服务端状态里

👉 **curl 没法"接管状态机"**

### 7. 行为链强度分级

| 级别                     | 用途   | 应用场景        |
| ------------------------ | ------ | --------------- |
| seq + ts                 | 基础   | 普通内容网站    |
| hb + seq                 | 中等   | 社交媒体平台    |
| 行为 + hb + seq          | 强     | 知乎 / 小红书   |
| 行为 + cursor + DOM 状态 | 非常强 | 金融 / 票务系统 |

---

## 开发指南

### 1. 项目初始化

#### 创建前端项目（Vue 3 + TypeScript）

```bash
# 使用 Vite 创建项目
npm create vite@latest frontend -- --template vue-ts
cd frontend

# 安装依赖
npm install
npm install @fingerprintjs/fingerprintjs
npm install vite-plugin-wasm vite-plugin-top-level-await

# 安装开发工具
npm install -D terser
```

#### 创建 WebAssembly 项目（Rust）

```bash
# 安装 Rust 和 wasm-pack
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
cargo install wasm-pack

# 创建项目
cargo new --lib wasm-sdk
cd wasm-sdk

# 添加 WebAssembly 目标
rustup target add wasm32-unknown-unknown
```

#### 创建后端项目（Golang）

```bash
# 初始化 Go 项目
mkdir backend
cd backend
go mod init risk-control-backend

# 安装依赖
go get github.com/gin-gonic/gin
go get github.com/go-redis/redis/v8
```

### 2. 开发流程

```mermaid
graph LR
    A[开发 Rust SDK] --> B[编译 WebAssembly]
    B --> C[集成到 Vue 项目]
    C --> D[开发前端组件]
    D --> E[测试前端功能]
    E --> F[开发 Go 后端]
    F --> G[联调测试]
    G --> H[部署上线]
```

### 3. 构建与部署

#### 前端构建

```bash
# 1. 先构建 WebAssembly
cd wasm-sdk
./build.sh

# 2. 再构建 Vue 项目
cd ../frontend
npm run build

# 输出目录: dist/
```

#### 后端构建

```bash
cd backend
go build -o risk-control-server main.go
```

#### Docker 部署

```dockerfile
# Dockerfile
FROM golang:1.21-alpine AS backend-builder
WORKDIR /app
COPY backend/ .
RUN go build -o server main.go

FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY frontend/ .
RUN npm install && npm run build

FROM nginx:alpine
COPY --from=frontend-builder /app/dist /usr/share/nginx/html
COPY --from=backend-builder /app/server /usr/local/bin/
COPY nginx.conf /etc/nginx/nginx.conf

CMD ["sh", "-c", "/usr/local/bin/server & nginx -g 'daemon off;'"]
```

### 4. 反调试与混淆

#### WebAssembly 混淆

```bash
# 使用 wasm-opt 优化和混淆
wasm-opt -Oz \
  --strip-debug \
  --strip-producers \
  --dce \
  -o output_opt.wasm \
  input.wasm
```

#### JavaScript 混淆

```javascript
// vite.config.ts
export default defineConfig({
  build: {
    minify: "terser",
    terser: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
      mangle: {
        toplevel: true,
      },
    },
  },
});
```

#### 反调试代码（可选）

```javascript
// src/sdk/anti-debug.ts
export function enableAntiDebug() {
  // 检测开发者工具
  setInterval(() => {
    const start = Date.now();
    debugger;
    if (Date.now() - start > 100) {
      // 开发者工具打开了
      window.location.href = "about:blank";
    }
  }, 1000);

  // 禁用右键
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  // 禁用 F12
  document.addEventListener("keydown", (e) => {
    if (e.key === "F12") e.preventDefault();
  });
}
```

### 5. 测试与验证

#### 单元测试（前端）

```bash
npm install -D vitest @vitest/ui
npm run test
```

#### 集成测试（后端）

```bash
cd backend
go test ./...
```

#### 性能测试

```bash
# 使用 ab 进行压力测试
ab -n 10000 -c 100 http://localhost:8080/api/v4/feed
```

### 6. 监控与日志

#### Redis 监控

```bash
# 查看当前活跃会话
redis-cli KEYS "session:*"

# 查看 seq 记录
redis-cli GET "seq:PAGE_ID"
```

#### Go 后端日志

```go
import "go.uber.org/zap"

logger, _ := zap.NewProduction()
logger.Info("风险检测",
    zap.String("fingerprint", fp),
    zap.Int("risk_score", score),
)
```

### 7. 最佳实践

#### 安全建议

- ✅ 定期轮换 WebAssembly 签名密钥
- ✅ 使用 HTTPS + HSTS
- ✅ 实施速率限制（Rate Limiting）
- ✅ 指纹黑名单定期更新
- ✅ 记录所有风险事件供分析

#### 性能优化

- ✅ WebAssembly 文件 < 500KB
- ✅ 首次加载时间 < 3s
- ✅ Redis 连接池复用
- ✅ 使用 CDN 分发前端资源

#### 开发规范

- ✅ 前端使用 TypeScript 严格模式
- ✅ 后端使用 golangci-lint
- ✅ 提交前运行所有测试
- ✅ 代码审查（Code Review）

---

## 部署清单

### 环境准备

- [ ] Redis 7.x 已安装并运行
- [ ] PostgreSQL / MongoDB 已安装（可选）
- [ ] Nginx 已配置反向代理
- [ ] SSL 证书已部署
- [ ] CDN 已配置（推荐）

### 配置项

**前端环境变量** (`.env.production`)

```bash
VITE_API_BASE_URL=https://api.example.com
VITE_SDK_VERSION=v1.0.0
```

**后端环境变量**

```bash
REDIS_HOST=localhost:6379
REDIS_PASSWORD=your_password
JWT_SECRET=your_jwt_secret
WASM_SECRET_KEY=your_wasm_key
```

### 启动服务

```bash
# 启动 Redis
redis-server

# 启动后端
./backend/server

# 启动 Nginx（托管前端）
nginx
```

### 健康检查

```bash
# 检查后端
curl http://localhost:8080/health

# 检查前端
curl https://example.com
```

---

## 参考资料

1. [FingerprintJS 官方文档](https://github.com/fingerprintjs/fingerprintjs)
2. [WebAssembly MDN 文档](https://developer.mozilla.org/en-US/docs/WebAssembly)
3. [wasm-pack 使用指南](https://rustwasm.github.io/wasm-pack/)
4. [Gin 框架文档](https://gin-gonic.com/docs/)
5. [Redis 最佳实践](https://redis.io/docs/manual/patterns/)

---

## 项目结构总览

```
project-root/
├── frontend/              # Vue 3 前端项目
│   ├── src/
│   │   ├── sdk/          # 风控 SDK
│   │   ├── components/   # Vue 组件
│   │   └── main.ts
│   ├── vite.config.ts
│   └── package.json
│
├── wasm-sdk/             # Rust WebAssembly 项目
│   ├── src/
│   │   ├── lib.rs
│   │   ├── fingerprint.rs
│   │   └── crypto.rs
│   ├── Cargo.toml
│   └── build.sh
│
├── backend/              # Golang 后端项目
│   ├── main.go
│   ├── middleware/
│   ├── service/
│   └── go.mod
│
└── docker-compose.yml    # Docker 编排文件
```

---

## 更新日志

### v1.0.0 (2026-01-07)

- ✅ 完成技术需求文档
- ✅ 定义前端、后端、WebAssembly 技术栈
- ✅ 设计行为链验证机制
- ✅ 提供完整代码示例

---

**文档维护者**: 开发团队
**最后更新**: 2026-01-07
**版本**: v1.0.0
