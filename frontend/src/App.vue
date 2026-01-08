<template>
  <div class="bento-container" :class="themeClass">
    <!-- Abstract Background Mesh -->
    <div class="mesh-bg"></div>

    <!-- Floating Navbar -->
    <nav class="glass-nav">
      <div class="nav-brand">
        <div class="logo-circle">🛡️</div>
        <div class="brand-text">
          <span class="name">SafeGuard</span>
          <span class="badge">PRO</span>
        </div>
      </div>

      <div class="nav-center">
        <div class="nav-pill active">{{ t("nav.dashboard") }}</div>
        <div class="nav-pill">{{ t("nav.analytics") }}</div>
        <div class="nav-pill">{{ t("nav.settings") }}</div>
      </div>

      <div class="nav-actions">
        <button
          class="glass-btn icon-only"
          @click="toggleLang"
          :title="locale === 'en' ? 'Switch to Chinese' : 'Switch to English'"
        >
          <span class="text-icon">{{ locale === "en" ? "CN" : "EN" }}</span>
        </button>
        <div class="user-pill">
          <span class="status-dot"></span>
          <span class="status-text">{{ t("status.online") }}</span>
        </div>
      </div>
    </nav>

    <!-- Main Content -->
    <main class="main-content">
      <!-- Bento Grid -->
      <div class="bento-grid">
        <!-- 1. Stats Block (Large) -->
        <div class="bento-card stats-card">
          <div class="card-header">
            <h3>{{ t("stat.visitor_identity") }}</h3>
            <span class="icon-indicator">🆔</span>
          </div>
          <div class="stat-main">
            <div class="fingerprint-display">
              {{ fingerprint || t("common.initializing") }}
            </div>
            <div class="stat-row">
              <div class="stat-item">
                <span class="label">{{ t("stat.trust") }}</span>
                <span class="value high">98%</span>
              </div>
              <div class="stat-item">
                <span class="label">{{ t("stat.session") }}</span>
                <span class="value">{{ sessionTime }}s</span>
              </div>
              <div class="stat-item">
                <span class="label">{{ t("stat.wasm") }}</span>
                <span class="value success">Active</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Controls Block -->
        <div class="bento-card controls-card">
          <div class="card-header">
            <h3>{{ t("panel.controls") }}</h3>
          </div>
          <div class="controls-grid">
            <button
              class="control-btn primary"
              @click="testApiCall"
              :disabled="loading"
            >
              <span class="btn-icon">⚡️</span>
              <span class="btn-label">{{ t("btn.normal") }}</span>
            </button>
            <button class="control-btn danger" @click="testReplayAttack">
              <span class="btn-icon">🔁</span>
              <span class="btn-label">{{ t("btn.replay") }}</span>
            </button>
            <button class="control-btn warning" @click="testInvalidRequest">
              <span class="btn-icon">⛔️</span>
              <span class="btn-label">{{ t("btn.invalid") }}</span>
            </button>
            <button class="control-btn secondary" @click="resetSession">
              <span class="btn-icon">🔄</span>
              <span class="btn-label">{{ t("btn.reset") }}</span>
            </button>
          </div>
        </div>

        <!-- 3. Network Traffic Block -->
        <div class="bento-card network-card">
          <div class="card-header">
            <h3>{{ t("panel.network") }}</h3>
            <span class="tech-badge">GZIP/BINARY</span>
          </div>
          <div class="terminal-window">
            <div class="code-line">> POST /api/fingerprint/generate</div>
            <div class="code-line">
              > Content-Type: application/octet-stream
            </div>
            <div class="code-line encrypted">
              {{ encryptedLogSnippet || "// " + t("common.waiting") }}
            </div>
          </div>
        </div>

        <!-- 4. System Console Block -->
        <div class="bento-card console-card">
          <div class="card-header">
            <h3>{{ t("panel.console") }}</h3>
          </div>
          <div class="console-output">
            <div v-if="apiResponse" class="log-entry success">
              <span class="time">{{ new Date().toLocaleTimeString() }}</span>
              <span class="msg"
                >[OK] {{ apiResponse.message || "Verified" }}</span
              >
            </div>
            <div v-if="errorMessage" class="log-entry error">
              <span class="time">{{ new Date().toLocaleTimeString() }}</span>
              <span class="msg">[BLK] {{ errorMessage }}</span>
            </div>
            <div v-if="!apiResponse && !errorMessage" class="log-entry info">
              <span class="time">{{ new Date().toLocaleTimeString() }}</span>
              <span class="msg">System ready...</span>
            </div>
          </div>
        </div>

        <!-- 5. Headers Block (Tall) -->
        <div class="bento-card headers-card">
          <div class="card-header">
            <h3>{{ t("panel.headers") }}</h3>
            <button class="mini-btn" @click="refreshHeaders">⟳</button>
          </div>
          <div class="headers-content">
            <div
              v-for="(value, key) in securityHeaders"
              :key="key"
              class="header-item"
            >
              <div class="header-key">{{ key }}</div>
              <div class="header-val" :title="value">{{ value }}</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { getSecurityHeaders } from "./sdk";
import { sessionManager } from "./sdk/session";
import { fetchFeed } from "./api/interceptor";

// --- i18n System ---
const locale = ref<"en" | "zh">("en");
const translations = {
  en: {
    "nav.dashboard": "Dashboard",
    "nav.analytics": "Analytics",
    "nav.settings": "Settings",
    "status.online": "Online",
    "hero.greeting": "Security Overview",
    "hero.subtitle": "Real-time browser fingerprinting and session protection.",
    "stat.visitor_identity": "Visitor Identity",
    "stat.trust": "Trust Score",
    "stat.session": "Session",
    "stat.wasm": "WASM Core",
    "common.initializing": "Initializing...",
    "common.waiting": "Waiting for traffic...",
    "panel.controls": "Actions",
    "panel.network": "Network Stream",
    "panel.console": "System Logs",
    "panel.headers": "Security Headers",
    "btn.normal": "Verify",
    "btn.replay": "Replay",
    "btn.invalid": "Invalid",
    "btn.reset": "Reset",
  },
  zh: {
    "nav.dashboard": "仪表盘",
    "nav.analytics": "分析",
    "nav.settings": "设置",
    "status.online": "在线",
    "hero.greeting": "安全概览",
    "hero.subtitle": "实时浏览器指纹识别与会话保护系统。",
    "stat.visitor_identity": "访客身份标识",
    "stat.trust": "信任评分",
    "stat.session": "会话",
    "stat.wasm": "WASM 核心",
    "common.initializing": "初始化中...",
    "common.waiting": "等待流量...",
    "panel.controls": "操作面板",
    "panel.network": "网络流监控",
    "panel.console": "系统日志",
    "panel.headers": "安全请求头",
    "btn.normal": "验证请求",
    "btn.replay": "重放攻击",
    "btn.invalid": "非法请求",
    "btn.reset": "重置",
  },
};

const t = (key: string) => (translations[locale.value] as any)[key] || key;
const toggleLang = () => (locale.value = locale.value === "en" ? "zh" : "en");

// --- Logic ---
const fingerprint = ref("");
const loading = ref(false);
const apiResponse = ref<any>(null);
const errorMessage = ref("");
const securityHeaders = ref<Record<string, string>>({});
const sessionTime = ref(0);
const encryptedLogSnippet = ref("");
let startTime = Date.now();
let updateTimer: number | null = null;
let savedNonce = "";

const updateStatus = () => {
  try {
    const ctx = sessionManager.getContext();
    fingerprint.value = ctx.fingerprint;
    if (startTime)
      sessionTime.value = Math.floor((Date.now() - startTime) / 1000);
  } catch (error) {}
};

const refreshHeaders = () => {
  try {
    securityHeaders.value = getSecurityHeaders();
    updateStatus();
    if (!encryptedLogSnippet.value && fingerprint.value) updateEncryptedLog();
  } catch (e) {}
};

const updateEncryptedLog = () => {
  // Simulate gzip compressed binary look
  const randomHex = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, "0")
  ).join(" ");
  encryptedLogSnippet.value = `[GZIP] 1f 8b 08 00 ... ${randomHex}`;
};

const testApiCall = async () => {
  loading.value = true;
  errorMessage.value = "";
  apiResponse.value = null;
  updateEncryptedLog();

  try {
    refreshHeaders();
    savedNonce = securityHeaders.value["x-sec-nonce"] || "";
    const result = await fetchFeed({ test: true, message: "Normal Request" });
    apiResponse.value = result;
  } catch (error: any) {
    errorMessage.value = error.response?.data?.error || error.message;
  } finally {
    loading.value = false;
  }
};

const testReplayAttack = async () => {
  if (!savedNonce) {
    errorMessage.value =
      locale.value === "en" ? "Run Verify first." : "请先运行验证请求。";
    return;
  }
  errorMessage.value = "";
  apiResponse.value = null;
  updateEncryptedLog();

  try {
    const headers = getSecurityHeaders();
    if (savedNonce) headers["x-sec-nonce"] = savedNonce;
    const response = await fetch("/api/v4/feed", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ test: true }),
    });

    if (!response.ok) {
      const data = await response.json();
      errorMessage.value = `Blocked: ${data.error}`;
    } else {
      errorMessage.value = "⚠️ Attack Successful";
    }
  } catch (e: any) {
    errorMessage.value = e.message;
  }
};

const testInvalidRequest = async () => {
  errorMessage.value = "";
  apiResponse.value = null;
  try {
    const response = await fetch("/api/v4/feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ test: true }),
    });
    if (!response.ok) {
      const data = await response.json();
      errorMessage.value = `Blocked: ${data.error}`;
    }
  } catch (e: any) {
    errorMessage.value = e.message;
  }
};

const resetSession = () => location.reload();

onMounted(() => {
  startTime = Date.now();
  updateStatus();
  refreshHeaders();
  updateTimer = window.setInterval(updateStatus, 1000);
});
onUnmounted(() => {
  if (updateTimer) clearInterval(updateTimer);
});
</script>

<style scoped>
/* Google/Apple-esque Bento Grid Variables */
:root {
  --glass-bg: rgba(255, 255, 255, 0.65);
  --glass-border: rgba(255, 255, 255, 0.5);
  --glass-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.07);
  --primary-accent: #2563eb;
  --text-main: #1e293b;
  --text-muted: #64748b;
  --bg-gradient: radial-gradient(
      at 0% 0%,
      hsla(253, 16%, 7%, 1) 0,
      transparent 50%
    ),
    radial-gradient(at 50% 0%, hsla(225, 39%, 30%, 1) 0, transparent 50%),
    radial-gradient(at 100% 0%, hsla(339, 49%, 30%, 1) 0, transparent 50%);
}

.bento-container {
  min-height: 100vh;
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter",
    sans-serif;
  color: var(--text-main);
  background: #fdfdfd;
  overflow-x: hidden;
}

/* Mesh Background */
.mesh-bg {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100vh;
  background-image: radial-gradient(
      at 40% 20%,
      rgba(99, 102, 241, 0.1) 0px,
      transparent 50%
    ),
    radial-gradient(at 80% 0%, rgba(236, 72, 153, 0.05) 0px, transparent 50%),
    radial-gradient(at 0% 50%, rgba(59, 130, 246, 0.1) 0px, transparent 50%);
  z-index: 0;
}

/* Glass Components */
.glass-nav {
  position: sticky;
  top: 1rem;
  margin: 0 auto;
  max-width: 90%;
  height: 64px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1.5rem;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.logo-circle {
  width: 32px;
  height: 32px;
  background: #eff6ff;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
}
.brand-text {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
  font-size: 1.1rem;
  color: #0f172a;
}
.badge {
  font-size: 0.65rem;
  background: #000;
  color: #fff;
  padding: 2px 6px;
  border-radius: 6px;
}

.nav-center {
  display: flex;
  background: rgba(0, 0, 0, 0.04);
  padding: 4px;
  border-radius: 12px;
}
.nav-pill {
  padding: 6px 16px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s;
}
.nav-pill.active {
  background: #fff;
  color: #000;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.glass-btn {
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  font-weight: 600;
  color: #475569;
  transition: background 0.2s;
}
.glass-btn:hover {
  background: rgba(0, 0, 0, 0.05);
}

.user-pill {
  padding: 6px 12px;
  background: #ecfdf5;
  border-radius: 20px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #059669;
}
.status-dot {
  width: 6px;
  height: 6px;
  background: #10b981;
  border-radius: 50%;
}

/* Main Content */
.main-content {
  position: relative;
  z-index: 1;
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.page-header {
  text-align: center;
  margin-bottom: 3rem;
  margin-top: 1rem;
}
.page-header h1 {
  font-size: 2.5rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  margin-bottom: 0.5rem;
  background: linear-gradient(135deg, #1e293b 0%, #475569 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.page-header p {
  color: #64748b;
  font-size: 1.1rem;
}

/* Bento Grid System */
.bento-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: auto auto; /* Flexible rows */
  gap: 1.5rem;
}

.bento-card {
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 10px 40px -10px rgba(0, 0, 0, 0.05);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.bento-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 15px 50px -10px rgba(0, 0, 0, 0.1);
  border-color: #fff;
}

/* Grid Placements */
.stats-card {
  grid-column: span 2;
}
.controls-card {
  grid-column: span 1;
  grid-row: span 2;
} /* Controls take full height of 2 rows on right? No, lets verify layout */
/* Lets try:
   Row 1: Stats (2/3), Controls (1/3)
   Row 2: Network (1/3), Headers (1/3), Console (1/3) -> Headers is tall, so maybe Headers (1/3 span 2 rows)
   Let's do:
   Stats: span 2
   Controls: span 1
   Network: span 1
   Console: span 1
   Headers: span 1
*/

/* Revised Grid placement for aesthetics */
.stats-card {
  grid-column: 1 / 3;
}
.controls-card {
  grid-column: 3 / 4;
  grid-row: 1 / 2;
}
.network-card {
  grid-column: 1 / 2;
  grid-row: 2 / 3;
}
.console-card {
  grid-column: 2 / 3;
  grid-row: 2 / 3;
}
.headers-card {
  grid-column: 3 / 4;
  grid-row: 2 / 3;
} /**/

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.25rem;
}
.card-header h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: #334155;
}
.icon-indicator {
  font-size: 1.2rem;
  opacity: 0.8;
}

/* Specific Card Styles */
.fingerprint-display {
  font-family: "SF Mono", monospace;
  font-size: 1.75rem;
  font-weight: 700;
  color: #2563eb;
  letter-spacing: -0.02em;
  margin-bottom: 1.5rem;
  word-break: break-all;
}
.stat-row {
  display: flex;
  gap: 2rem;
}
.stat-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.stat-item .label {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #94a3b8;
  letter-spacing: 0.05em;
}
.stat-item .value {
  font-size: 1.25rem;
  font-weight: 700;
  color: #1e293b;
}
.stat-item .value.success {
  color: #10b981;
}
.stat-item .value.high {
  color: #10b981;
}

.controls-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  height: 100%;
}
.control-btn {
  border: none;
  border-radius: 16px;
  padding: 1rem;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-weight: 600;
  font-size: 0.85rem;
  transition: transform 0.1s;
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid rgba(0, 0, 0, 0.05);
  color: #475569;
}
.control-btn:hover {
  background: #fff;
}
.control-btn:active {
  transform: scale(0.96);
}
.control-btn.primary {
  background: #2563eb;
  color: #fff;
}
.control-btn.primary:hover {
  background: #1d4ed8;
}
.control-btn.danger {
  background: #fee2e2;
  color: #dc2626;
}
.control-btn.danger:hover {
  background: #fecaca;
}
.control-btn.warning {
  background: #fef3c7;
  color: #d97706;
}
.control-btn.secondary {
  background: #f1f5f9;
}

.tech-badge {
  font-size: 0.65rem;
  background: #e0e7ff;
  color: #4338ca;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 700;
}
.terminal-window {
  background: #1e293b;
  border-radius: 12px;
  padding: 1rem;
  font-family: "SF Mono", monospace;
  font-size: 0.75rem;
  color: #e2e8f0;
  height: 160px;
  overflow-y: auto;
}
.code-line {
  margin-bottom: 4px;
  opacity: 0.8;
}
.code-line.encrypted {
  color: #facc15;
  word-break: break-all;
  opacity: 1;
}

.console-output {
  height: 160px;
  overflow-y: auto;
  font-family: "SF Mono", monospace;
  font-size: 0.75rem;
}
.log-entry {
  margin-bottom: 6px;
  padding: 4px 8px;
  border-radius: 4px;
  display: flex;
  gap: 8px;
}
.log-entry.success {
  background: #ecfdf5;
  color: #047857;
}
.log-entry.error {
  background: #fef2f2;
  color: #b91c1c;
}
.log-entry.info {
  background: #f8fafc;
  color: #64748b;
}

.headers-content {
  height: 160px;
  overflow-y: auto;
  font-size: 0.75rem;
  font-family: "SF Mono", monospace;
}
.header-item {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}
.header-key {
  color: #64748b;
  font-weight: 500;
}
.header-val {
  color: #059669;
  max-width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mini-btn {
  border: none;
  background: none;
  font-size: 1rem;
  cursor: pointer;
  color: #94a3b8;
}
.mini-btn:hover {
  color: #2563eb;
  transform: rotate(180deg);
  transition: transform 0.3s;
}

@media (max-width: 1024px) {
  .bento-grid {
    grid-template-columns: 1fr;
  }
  .stats-card,
  .controls-card,
  .network-card,
  .console-card,
  .headers-card {
    grid-column: auto;
    grid-row: auto;
  }
  .controls-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
@media (max-width: 640px) {
  .controls-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
