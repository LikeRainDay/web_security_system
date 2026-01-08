import { initFingerprint, getCurrentFingerprint } from "./fingerprint";
import { sessionManager } from "./session";
import { startBehaviorTracking, stopBehaviorTracking } from "./tracker";
import type { SDKConfig, BehaviorData } from "../types";

// WebAssembly 模块类型声明
declare module "./wasm/behavior_sdk.js" {
  export function sign_behavior(data: string, secretKey: string): string;
  export function generate_fingerprint_supplement(): string;
  export default function init(): Promise<void>;
}

let wasmModule: any = null;
let wasmReady = false;
let sdkConfig: SDKConfig | null = null;

/**
 * 初始化安全 SDK
 *
 * @param config SDK 配置
 * @returns 初始化结果（包含指纹和页面 ID）
 */
export async function initSDK(config: SDKConfig) {
  try {
    sdkConfig = config;

    if (config.debug) {
      console.log("🚀 开始初始化安全 SDK...");
    }

    // 1. 加载 WebAssembly 模块
    if (!wasmReady) {
      if (config.debug) {
        console.log("📦 加载 WebAssembly 模块...");
      }

      // 动态导入 WASM
      wasmModule = await import("./wasm/behavior_sdk.js");
      await wasmModule.default();
      wasmReady = true;

      if (config.debug) {
        console.log("✅ WebAssembly 加载成功");
      }
    }

    // 2. 生成浏览器指纹 (同时获取最新 Session 密钥)
    if (config.debug) {
      console.log("🔍 采集浏览器指纹并建立会话...");
    }
    // initFingerprint 现在返回 { fingerprint, secretKey, confidence }
    const { fingerprint, secretKey } = await initFingerprint();

    // 3. (已合并) 从后端获取动态密钥
    if (config.debug) {
      console.log("🔑 获取签名密钥成功");
    }
    // const secretKey = await fetchSecretKey(config.apiBaseUrl, fingerprint);

    // 4. 初始化会话
    sessionManager.init(fingerprint, secretKey);

    // 5. 启动行为追踪
    startBehaviorTracking(config);

    // 6. 启用反调试（可选）
    if (config.enableAntiDebug) {
      enableAntiDebug();
    }

    const ctx = sessionManager.getContext();

    if (config.debug) {
      console.log("✅ SDK 初始化完成", {
        fingerprint,
        pageId: ctx.pageId,
        wasmReady,
      });
    }

    return {
      fingerprint,
      pageId: ctx.pageId,
      success: true,
    };
  } catch (error) {
    console.error("❌ SDK 初始化失败:", error);
    throw error;
  }
}

/**
 * 获取当前行为数据
 */
export function getCurrentBehaviorData(): BehaviorData {
  if (!sessionManager) {
    throw new Error("SessionManager not initialized");
  }

  const ctx = sessionManager.getContext();
  const now = Date.now();

  return {
    seq: ctx.seq,
    page_id: ctx.pageId, // 使用 snake_case 匹配 WASM/后端
    last_scroll: now - ctx.lastScrollTs,
    last_mouse: now - ctx.lastMouseTs,
    timestamp: now,
    nonce: generateNonce(),
    url: window.location.href, // 添加当前页面 URL
    // 可选：添加关键 cookie（需要权衡隐私）
    // cookies: getRelevantCookies(),
  };
}

/**
 * 生成随机 nonce（用于防止重放攻击）
 */
function generateNonce(): string {
  // 优先使用 crypto.randomUUID
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  // 降级方案：时间戳 + 随机数
  return `${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
}

/**
 * 获取相关 Cookie（可选功能）
 * 注意：出于隐私考虑，默认不启用
 * 如需启用，请在 BehaviorData 中添加 cookies 字段
 */
function getRelevantCookies(): string {
  // 获取特定的用户标识 cookie，而非全部 cookie
  // 示例：只获取用户 ID 或会话 ID
  const cookieList = document.cookie.split(";");
  const relevantCookies: Record<string, string> = {};

  // 白名单：只收集特定 cookie
  const allowedCookies = ["user_id", "session_id", "_ga"]; // 根据实际需求配置

  cookieList.forEach((cookie) => {
    const [name, value] = cookie.trim().split("=");
    if (allowedCookies.includes(name)) {
      relevantCookies[name] = value;
    }
  });

  return JSON.stringify(relevantCookies);
}

/**
 * 生成行为签名 Token
 *
 * @param behaviorData 行为数据（可选，默认使用当前数据）
 * @returns 签名 Token
 */
export function signBehavior(behaviorData?: BehaviorData): string {
  if (!wasmReady || !wasmModule) {
    throw new Error("WebAssembly 未就绪");
  }

  const ctx = sessionManager.getContext();
  if (!ctx.secretKey) {
    throw new Error("签名密钥未设置");
  }

  // 使用提供的数据或当前行为数据
  const data = behaviorData || getCurrentBehaviorData();

  // 调用 WASM 签名函数
  const dataJson = JSON.stringify(data);
  const token = wasmModule.sign_behavior(dataJson, ctx.secretKey);

  if (sdkConfig?.debug) {
    const plainText = `${data.seq}|${data.page_id}|${data.timestamp}|${data.nonce}|${data.url}`;
    console.log("🔐 Generating Signature:", {
      plainText,
      token: token.substring(0, 16) + "...",
    });
  }

  return token;
}

/**
 * 获取安全请求头
 * 使用命名空间设计 x-sec-* (参考知乎 x-za-*)
 *
 * @param path 请求路径 (可选, 用于签名验证)
 * @returns 包含安全信息的 Headers
 */
export function getSecurityHeaders(path?: string): Record<string, string> {
  const ctx = sessionManager.getContext();
  const behaviorData = getCurrentBehaviorData();

  // 关键修正: 签名时的数据必须与后端验证逻辑一致
  // 1. 后端使用 API Path (c.Request.URL.Path) 而不是页面 URL
  // 2. 后端默认 last_scroll/last_mouse 为 0 (除非 body 中显式包含)
  const signingData: BehaviorData = {
    ...behaviorData,
    url: path || behaviorData.url, // 如果提供了 path，使用 path 签名
    last_scroll: 0, // 强制为 0 以匹配后端默认值
    last_mouse: 0, // 强制为 0 以匹配后端默认值
  };

  const token = signBehavior(signingData);

  return {
    // 安全命名空间 x-sec-*
    "x-sec-token": token, // HMAC 签名
    "x-sec-seq": String(behaviorData.seq), // 序列号
    "x-sec-fp": ctx.fingerprint, // 指纹
    "x-sec-nonce": behaviorData.nonce, // 防重放随机数
    "x-sec-ts": String(behaviorData.timestamp), // 时间戳
    "x-sec-pid": ctx.pageId, // 页面 ID
    "x-sec-v": "1.0.0", // SDK 版本
  };
}

/**
 * 销毁 SDK
 */
export function destroySDK(): void {
  stopBehaviorTracking();
  sessionManager.reset();

  if (sdkConfig?.debug) {
    console.log("🛑 SDK 已销毁");
  }
}

/**
 * 反调试功能（可选）
 */
function enableAntiDebug(): void {
  if (sdkConfig?.debug) {
    console.log("🛡️ 反调试已启用");
    return; // 调试模式下不启用
  }

  // 检测开发者工具
  let devtoolsOpen = false;
  const threshold = 160;

  const detectDevTools = () => {
    const start = Date.now();
    debugger;
    const end = Date.now();

    if (end - start > 100) {
      devtoolsOpen = true;
      console.warn("检测到开发者工具");
      // 可选：重定向或显示警告
      // window.location.href = 'about:blank'
    }
  };

  // 定期检测
  setInterval(detectDevTools, 1000);

  // 禁用右键菜单
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  // 禁用 F12
  document.addEventListener("keydown", (e) => {
    if (e.key === "F12" || (e.ctrlKey && e.shiftKey && e.key === "I")) {
      e.preventDefault();
    }
  });
}

// 导出所有功能
export { getCurrentFingerprint };
export type { SDKConfig, BehaviorData };
