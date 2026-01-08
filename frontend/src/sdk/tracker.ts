import { sessionManager } from "./session";
import type { SDKConfig } from "../types";

let config: SDKConfig | null = null;

/**
 * 启动行为采集器
 */
export function startBehaviorTracking(sdkConfig: SDKConfig): void {
  config = sdkConfig;

  // 启动滚动监听
  startScrollTracking();

  // 启动鼠标移动监听
  startMouseTracking();

  // 心跳已移除 - 使用被动验证，每个业务请求都会更新会话状态

  if (config.debug) {
    console.log("📊 行为采集器已启动（心跳已禁用）");
  }
}

/**
 * 停止行为采集
 */
export function stopBehaviorTracking(): void {
  // 停止滚动监听
  document.removeEventListener("scroll", handleScroll);

  // 停止鼠标监听
  document.removeEventListener("mousemove", handleMouseMove);

  // 心跳已移除

  if (config?.debug) {
    console.log("📊 行为采集器已停止");
  }
}

/**
 * 滚动监听
 */
function startScrollTracking(): void {
  document.addEventListener("scroll", handleScroll, { passive: true });
}

function handleScroll(): void {
  sessionManager.updateScrollTime();
}

/**
 * 鼠标移动监听（带节流）
 */
let mouseThrottle = 0;
const MOUSE_THROTTLE_MS = 100;

function startMouseTracking(): void {
  document.addEventListener("mousemove", handleMouseMove, { passive: true });
}

function handleMouseMove(): void {
  const now = Date.now();
  if (now - mouseThrottle < MOUSE_THROTTLE_MS) {
    return;
  }
  mouseThrottle = now;
  sessionManager.updateMouseTime();
}
