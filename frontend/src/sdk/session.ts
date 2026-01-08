import type { SessionContext } from "../types";

/**
 * 会话管理器
 */
class SessionManager {
  private context: SessionContext | null = null;

  /**
   * 初始化会话
   */
  init(fingerprint: string, secretKey?: string): void {
    this.context = {
      pageId: this.generatePageId(),
      seq: 0,
      lastScrollTs: Date.now(),
      lastMouseTs: Date.now(),
      fingerprint,
      secretKey,
    };
  }

  /**
   * 获取会话上下文
   */
  getContext(): SessionContext {
    if (!this.context) {
      throw new Error("会话未初始化，请先调用 initSDK()");
    }
    return this.context;
  }

  /**
   * 递增序列号
   */
  nextSeq(): number {
    if (!this.context) {
      throw new Error("会话未初始化");
    }
    return ++this.context.seq;
  }

  /**
   * 更新滚动时间戳
   */
  updateScrollTime(): void {
    if (this.context) {
      this.context.lastScrollTs = Date.now();
    }
  }

  /**
   * 更新鼠标时间戳
   */
  updateMouseTime(): void {
    if (this.context) {
      this.context.lastMouseTs = Date.now();
    }
  }

  /**
   * 设置密钥（从后端动态获取）
   */
  setSecretKey(key: string): void {
    if (this.context) {
      this.context.secretKey = key;
    }
  }

  /**
   * 生成页面唯一 ID
   */
  private generatePageId(): string {
    // 使用 crypto.randomUUID (现代浏览器) 或降级方案
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }

    // 降级：时间戳 + 随机数
    return `page_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 重置会话
   */
  reset(): void {
    this.context = null;
  }
}

export const sessionManager = new SessionManager();
