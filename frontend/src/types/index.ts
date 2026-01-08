/**
 * 行为数据接口
 */
export interface BehaviorData {
  seq: number;
  page_id: string;
  last_scroll: number;
  last_mouse: number;
  timestamp: number;
  nonce: string; // 随机数，防止重放攻击
  url: string; // 当前页面 URL
}

/**
 * 会话上下文
 */
export interface SessionContext {
  pageId: string;
  seq: number;
  lastScrollTs: number;
  lastMouseTs: number;
  fingerprint: string;
  secretKey?: string;
}

/**
 * SDK 配置
 */
export interface SDKConfig {
  apiBaseUrl: string;
  heartbeatInterval?: number; // 心跳间隔 (ms)，默认 3000
  enableAntiDebug?: boolean; // 是否启用反调试
  debug?: boolean; // 调试模式
}

/**
 * 风险评分响应
 */
export interface RiskResponse {
  score: number;
  risk: "low" | "medium" | "high";
  allowed: boolean;
  reason?: string[];
}
