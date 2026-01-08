/**
 * 安全 SDK - 纯 JavaScript 版本
 * 框架无关，可用于任何前端项目
 *
 * @version 1.0.0
 * @author Safe Team
 */

import FingerprintJS from "@fingerprintjs/fingerprintjs";

/**
 * SDK 配置
 * @typedef {Object} SDKConfig
 * @property {string} apiBaseUrl - API 基础 URL
 * @property {number} [heartbeatInterval=3000] - 心跳间隔（毫秒）
 * @property {boolean} [enableAntiDebug=false] - 是否启用反调试
 * @property {boolean} [debug=false] - 调试模式
 */

/**
 * 行为数据
 * @typedef {Object} BehaviorData
 * @property {number} seq - 序列号
 * @property {string} pageId - 页面 ID
 * @property {number} lastScroll - 最后滚动时间差
 * @property {number} lastMouse - 最后鼠标移动时间差
 * @property {number} timestamp - 时间戳
 */

class SafeSecuritySDK {
  constructor() {
    // 会话上下文
    this.context = {
      pageId: null,
      seq: 0,
      lastScrollTs: 0,
      lastMouseTs: 0,
      fingerprint: null,
      secretKey: null,
    };

    // WebAssembly 模块
    this.wasmModule = null;
    this.wasmReady = false;

    // 配置
    this.config = null;

    // 定时器
    this.heartbeatTimer = null;
    this.mouseThrottle = 0;

    // 绑定方法
    this._handleScroll = this._handleScroll.bind(this);
    this._handleMouseMove = this._handleMouseMove.bind(this);
  }

  /**
   * 初始化 SDK
   * @param {SDKConfig} config - 配置对象
   * @returns {Promise<{fingerprint: string, pageId: string, success: boolean}>}
   */
  async init(config) {
    try {
      this.config = {
        heartbeatInterval: 3000,
        enableAntiDebug: false,
        debug: false,
        ...config,
      };

      this._log("🚀 开始初始化安全 SDK...");

      // 1. 加载 WebAssembly 模块
      await this._loadWasm();

      // 2. 生成浏览器指纹
      this._log("🔍 采集浏览器指纹...");
      const fingerprint = await this._initFingerprint();
      this.context.fingerprint = fingerprint;

      // 3. 从后端获取密钥
      this._log("🔑 获取签名密钥...");
      const secretKey = await this._fetchSecretKey(fingerprint);
      this.context.secretKey = secretKey;

      // 4. 初始化会话
      this.context.pageId = this._generatePageId();
      this.context.lastScrollTs = Date.now();
      this.context.lastMouseTs = Date.now();

      // 5. 启动行为追踪
      this._startTracking();

      // 6. 启用反调试（可选）
      if (this.config.enableAntiDebug) {
        this._enableAntiDebug();
      }

      this._log("✅ SDK 初始化完成", {
        fingerprint,
        pageId: this.context.pageId,
      });

      return {
        fingerprint,
        pageId: this.context.pageId,
        success: true,
      };
    } catch (error) {
      console.error("❌ SDK 初始化失败:", error);
      throw error;
    }
  }

  /**
   * 销毁 SDK
   */
  destroy() {
    this._stopTracking();
    this.context = {
      pageId: null,
      seq: 0,
      lastScrollTs: 0,
      lastMouseTs: 0,
      fingerprint: null,
      secretKey: null,
    };
    this._log("🛑 SDK 已销毁");
  }

  /**
   * 获取当前行为数据
   * @returns {BehaviorData}
   */
  getCurrentBehaviorData() {
    const now = Date.now();
    return {
      seq: this.context.seq,
      pageId: this.context.pageId,
      lastScroll: now - this.context.lastScrollTs,
      lastMouse: now - this.context.lastMouseTs,
      timestamp: now,
    };
  }

  /**
   * 生成行为签名 Token
   * @param {BehaviorData} [behaviorData] - 行为数据（可选）
   * @returns {string} 签名 Token
   */
  signBehavior(behaviorData) {
    if (!this.wasmReady || !this.wasmModule) {
      throw new Error("WebAssembly 未就绪");
    }

    if (!this.context.secretKey) {
      throw new Error("签名密钥未设置");
    }

    const data = behaviorData || this.getCurrentBehaviorData();
    const dataJson = JSON.stringify(data);
    const token = this.wasmModule.sign_behavior(
      dataJson,
      this.context.secretKey
    );

    this._log("🔐 生成签名 Token:", {
      seq: data.seq,
      token: token.substring(0, 16) + "...",
    });

    return token;
  }

  /**
   * 获取安全请求头
   * @returns {Object} Headers 对象
   */
  getSecurityHeaders() {
    const behaviorData = this.getCurrentBehaviorData();
    const token = this.signBehavior(behaviorData);

    return {
      "X-Behavior-Token": token,
      "X-Seq": String(behaviorData.seq),
      "X-Page-ID": this.context.pageId,
      "X-Fingerprint": this.context.fingerprint,
      "X-Timestamp": String(behaviorData.timestamp),
    };
  }

  /**
   * 递增序列号
   * @returns {number}
   */
  nextSeq() {
    return ++this.context.seq;
  }

  // ========== 私有方法 ==========

  /**
   * 加载 WebAssembly 模块
   * @private
   */
  async _loadWasm() {
    if (this.wasmReady) return;

    this._log("📦 加载 WebAssembly 模块...");

    try {
      // 动态导入 WASM（需要在构建时处理）
      const wasmPath = this.config.wasmPath || "./wasm/behavior_sdk.js";
      this.wasmModule = await import(/* @vite-ignore */ wasmPath);

      if (typeof this.wasmModule.default === "function") {
        await this.wasmModule.default();
      }

      this.wasmReady = true;
      this._log("✅ WebAssembly 加载成功");
    } catch (error) {
      console.error("WebAssembly 加载失败:", error);
      throw error;
    }
  }

  /**
   * 初始化指纹
   * @private
   */
  async _initFingerprint() {
    try {
      const fp = await FingerprintJS.load();
      const result = await fp.get();

      // 缓存到 SessionStorage
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("_safe_fp", result.visitorId);
      }

      return result.visitorId;
    } catch (error) {
      console.error("指纹采集失败:", error);
      // 降级方案
      const tempId = `temp_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`;
      return tempId;
    }
  }

  /**
   * 从后端获取密钥
   * @private
   */
  async _fetchSecretKey(fingerprint) {
    try {
      const response = await fetch(`${this.config.apiBaseUrl}/api/init`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fingerprint }),
      });

      if (!response.ok) {
        throw new Error(`获取密钥失败: ${response.statusText}`);
      }

      const data = await response.json();
      return data.secretKey;
    } catch (error) {
      console.warn("获取密钥失败，使用降级方案:", error);
      return "dev_fallback_secret_key_12345";
    }
  }

  /**
   * 启动行为追踪
   * @private
   */
  _startTracking() {
    // 滚动监听
    document.addEventListener("scroll", this._handleScroll, { passive: true });

    // 鼠标移动监听
    document.addEventListener("mousemove", this._handleMouseMove, {
      passive: true,
    });

    // 心跳
    this.heartbeatTimer = setInterval(() => {
      this._sendHeartbeat();
    }, this.config.heartbeatInterval);

    this._log("📊 行为采集器已启动");
  }

  /**
   * 停止行为追踪
   * @private
   */
  _stopTracking() {
    document.removeEventListener("scroll", this._handleScroll);
    document.removeEventListener("mousemove", this._handleMouseMove);

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    this._log("📊 行为采集器已停止");
  }

  /**
   * 处理滚动事件
   * @private
   */
  _handleScroll() {
    this.context.lastScrollTs = Date.now();
  }

  /**
   * 处理鼠标移动事件（带节流）
   * @private
   */
  _handleMouseMove() {
    const now = Date.now();
    if (now - this.mouseThrottle < 100) return;

    this.mouseThrottle = now;
    this.context.lastMouseTs = now;
  }

  /**
   * 发送心跳
   * @private
   */
  async _sendHeartbeat() {
    try {
      await fetch(`${this.config.apiBaseUrl}/api/hb`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Page-ID": this.context.pageId,
          "X-Seq": String(this.nextSeq()),
          "X-Fingerprint": this.context.fingerprint,
        },
        body: JSON.stringify({ timestamp: Date.now() }),
      });

      this._log("💓 心跳已发送");
    } catch (error) {
      console.error("心跳发送失败:", error);
    }
  }

  /**
   * 生成页面 ID
   * @private
   */
  _generatePageId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `page_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 启用反调试
   * @private
   */
  _enableAntiDebug() {
    if (this.config.debug) {
      this._log("🛡️ 反调试已启用（调试模式下不生效）");
      return;
    }

    // 检测开发者工具
    setInterval(() => {
      const start = Date.now();
      debugger;
      const end = Date.now();
      if (end - start > 100) {
        console.warn("检测到开发者工具");
      }
    }, 1000);

    // 禁用右键
    document.addEventListener("contextmenu", (e) => e.preventDefault());

    // 禁用 F12
    document.addEventListener("keydown", (e) => {
      if (e.key === "F12" || (e.ctrlKey && e.shiftKey && e.key === "I")) {
        e.preventDefault();
      }
    });
  }

  /**
   * 调试日志
   * @private
   */
  _log(...args) {
    if (this.config && this.config.debug) {
      console.log("[SafeSDK]", ...args);
    }
  }
}

// 导出单例实例
const sdk = new SafeSecuritySDK();

// 默认导出
export default sdk;

// 命名导出
export { SafeSecuritySDK, sdk };

// UMD 支持（用于 CDN）
if (typeof window !== "undefined") {
  window.SafeSecuritySDK = SafeSecuritySDK;
  window.safeSDK = sdk;
}
