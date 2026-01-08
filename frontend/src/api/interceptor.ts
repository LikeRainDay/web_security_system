import axios, { type InternalAxiosRequestConfig } from "axios";
import { getSecurityHeaders, getCurrentBehaviorData } from "../sdk";
import { sessionManager } from "../sdk/session";

/**
 * 创建 Axios 实例
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8080",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * 请求拦截器 - 自动添加安全 Headers
 */
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    try {
      // 跳过不需要签名的接口
      const skipPaths = ["/api/init", "/health"];
      if (skipPaths.some((path) => config.url?.includes(path))) {
        return config;
      }

      // 获取安全头 (传入请求路径用于签名)
      const securityHeaders = getSecurityHeaders(config.url);

      // 合并到请求头
      config.headers = {
        ...config.headers,
        ...securityHeaders,
      } as any;

      console.log("🔒 请求已加密:", {
        url: config.url,
        seq: securityHeaders["x-sec-seq"],
        token: (securityHeaders["x-sec-token"] || "").substring(0, 16) + "...",
      });

      return config;
    } catch (error) {
      console.error("请求拦截器错误:", error);
      return Promise.reject(error);
    }
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * 响应拦截器 - 处理风控拦截
 */
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      const { status, data } = error.response;

      // 403: 风控拦截
      if (status === 403) {
        console.error("🚫 请求被风控系统拦截:", data);

        // 可以在这里触发用户提示或重新初始化
        if (
          data.error === "invalid sequence" ||
          data.error === "heartbeat timeout"
        ) {
          console.warn("会话可能已过期，建议刷新页面");
        }
      }
    }

    return Promise.reject(error);
  }
);

/**
 * API 调用示例
 */

export async function fetchFeed(params?: any) {
  const response = await apiClient.post("/api/v4/feed", params);
  return response.data;
}

export async function sendHeartbeat() {
  const ctx = sessionManager.getContext();
  const response = await apiClient.post("/api/hb", {
    pageId: ctx.pageId,
    timestamp: Date.now(),
  });
  return response.data;
}
