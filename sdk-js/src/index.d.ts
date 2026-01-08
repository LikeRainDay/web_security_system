/**
 * SDK 配置
 */
export interface SDKConfig {
  /** API 基础 URL */
  apiBaseUrl: string;
  /** 心跳间隔（毫秒），默认 3000 */
  heartbeatInterval?: number;
  /** 是否启用反调试，默认 false */
  enableAntiDebug?: boolean;
  /** 调试模式，默认 false */
  debug?: boolean;
  /** WebAssembly 模块路径 */
  wasmPath?: string;
}

/**
 * 行为数据
 */
export interface BehaviorData {
  /** 序列号 */
  seq: number;
  /** 页面 ID */
  pageId: string;
  /** 最后滚动时间差（毫秒） */
  lastScroll: number;
  /** 最后鼠标移动时间差（毫秒） */
  lastMouse: number;
  /** 时间戳 */
  timestamp: number;
}

/**
 * 初始化结果
 */
export interface InitResult {
  /** 浏览器指纹 */
  fingerprint: string;
  /** 页面 ID */
  pageId: string;
  /** 是否成功 */
  success: boolean;
}

/**
 * 安全请求头
 */
export interface SecurityHeaders {
  "X-Behavior-Token": string;
  "X-Seq": string;
  "X-Page-ID": string;
  "X-Fingerprint": string;
  "X-Timestamp": string;
}

/**
 * 安全 SDK 类
 */
export declare class SafeSecuritySDK {
  /**
   * 初始化 SDK
   * @param config - 配置对象
   * @returns Promise<初始化结果>
   */
  init(config: SDKConfig): Promise<InitResult>;

  /**
   * 销毁 SDK
   */
  destroy(): void;

  /**
   * 获取当前行为数据
   * @returns 行为数据对象
   */
  getCurrentBehaviorData(): BehaviorData;

  /**
   * 生成行为签名 Token
   * @param behaviorData - 行为数据（可选，默认使用当前数据）
   * @returns 签名 Token
   */
  signBehavior(behaviorData?: BehaviorData): string;

  /**
   * 获取安全请求头
   * @returns Headers 对象
   */
  getSecurityHeaders(): SecurityHeaders;

  /**
   * 递增并返回新的序列号
   * @returns 新的序列号
   */
  nextSeq(): number;
}

/**
 * SDK 单例实例
 */
declare const sdk: SafeSecuritySDK;

export default sdk;
export { sdk };
