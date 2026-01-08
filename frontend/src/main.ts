import { createApp } from "vue";
import "./style.css";
import App from "./App.vue";
import { initSDK } from "./sdk";

const app = createApp(App);

// 在应用启动时初始化 SDK
(async () => {
  try {
    const result = await initSDK({
      apiBaseUrl: import.meta.env.VITE_API_BASE_URL || "http://localhost:8080",
      heartbeatInterval: 3000,
      enableAntiDebug: false, // 开发环境关闭反调试
      debug: true, // 开启调试日志
    });

    console.log("✅ 安全 SDK 初始化成功:", result);

    // 挂载应用
    app.mount("#app");
  } catch (error) {
    console.error("❌ 安全 SDK 初始化失败:", error);
    // 仍然挂载应用，但显示错误提示
    app.mount("#app");
  }
})();
