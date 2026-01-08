/**
 * 指纹组件收集器
 * 参考 FingerprintJS 的熵源收集方式
 */

export interface FingerprintComponents {
  // 已哈希的敏感组件
  canvas: string; // Canvas 指纹哈希
  webgl: string; // WebGL 指纹哈希
  audio: string; // Audio 指纹哈希
  fonts: string; // 字体列表哈希

  // 非敏感组件（原值）
  screen: string; // 屏幕信息
  timezone: string; // 时区
  language: string; // 语言
  platform: string; // 平台
  hardwareConcurrency: number; // CPU 核心数
  deviceMemory: number; // 设备内存
  colorDepth: number; // 颜色深度
  colorGamut: string; // 色域
  touchSupport: boolean; // 触摸支持
  cookiesEnabled: boolean; // Cookie 支持
}

/**
 * SHA-256 哈希函数
 */
async function sha256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 获取 Canvas 指纹
 */
function getCanvasFingerprint(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 50;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "no-canvas";

    // 绘制文本（参考 FingerprintJS）
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f60";
    ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = "#069";
    ctx.font = "14px Arial";
    ctx.fillText("Canvas 🎨 fingerprint", 2, 15);
    ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
    ctx.fillText("Canvas 🎨 fingerprint", 4, 17);

    return canvas.toDataURL();
  } catch (e) {
    return "canvas-error";
  }
}

/**
 * 获取 WebGL 指纹
 */
function getWebGLFingerprint(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext);
    if (!gl) return "no-webgl";

    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (!debugInfo) return "no-debug-info";

    const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
    const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);

    // 收集更多参数
    const params = [
      vendor,
      renderer,
      gl.getParameter(gl.VERSION),
      gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      gl.getParameter(gl.MAX_TEXTURE_SIZE),
      gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
    ];

    return params.join("|");
  } catch (e) {
    return "webgl-error";
  }
}

/**
 * 获取 Audio 指纹
 */
async function getAudioFingerprint(): Promise<string> {
  try {
    const AudioContext =
      window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return "no-audio";

    const context = new AudioContext();

    // 如果 AudioContext 处于 suspended 状态（通常由于没有用户手势），
    // 它可能无法启动 oscillator，导致 scriptProcessor 永远不触发 onaudioprocess。
    // 因此需要一个超时机制来避免阻塞。
    const timeoutPromise = new Promise<string>((resolve) => {
      setTimeout(() => {
        resolve("audio-timeout");
      }, 200); // 200ms 超时
    });

    const fingerprintPromise = new Promise<string>((resolve) => {
      const oscillator = context.createOscillator();
      const analyser = context.createAnalyser();
      const gainNode = context.createGain();
      const scriptProcessor = context.createScriptProcessor(4096, 1, 1);

      gainNode.gain.value = 0; // 静音
      oscillator.type = "triangle";
      oscillator.connect(analyser);
      analyser.connect(scriptProcessor);
      scriptProcessor.connect(gainNode);
      gainNode.connect(context.destination);

      scriptProcessor.onaudioprocess = (event) => {
        const output = event.inputBuffer.getChannelData(0);
        const hash = Array.from(output.slice(0, 30))
          .map((x) => x.toFixed(6))
          .join(",");

        oscillator.stop();
        scriptProcessor.disconnect();
        // 这里不关闭 context，由 race 的 finally 块统一处理（如果有）
        // 或者就在这里 resolve，外层统一处理关闭
        resolve(hash);
      };

      oscillator.start(0);
    });

    // 使用 Promise.race
    const result = await Promise.race([fingerprintPromise, timeoutPromise]);

    // 清理资源
    if (context.state !== "closed") {
      context.close().catch(() => {});
    }

    return result;
  } catch (e) {
    return "audio-error";
  }
}

/**
 * 检测字体
 */
function getFontsList(): string[] {
  const baseFonts = ["monospace", "sans-serif", "serif"];
  const testFonts = [
    "Arial",
    "Verdana",
    "Times New Roman",
    "Courier New",
    "Georgia",
    "Palatino",
    "Garamond",
    "Comic Sans MS",
    "Trebuchet MS",
    "Arial Black",
    "Impact",
    "Tahoma",
  ];

  const detectedFonts: string[] = [];
  const testString = "mmmmmmmmmmlli";
  const testSize = "72px";

  // 创建测试容器
  const container = document.createElement("span");
  container.style.position = "absolute";
  container.style.left = "-9999px";
  container.style.fontSize = testSize;
  container.innerHTML = testString;
  document.body.appendChild(container);

  // 测量基准字体
  const baseMeasures: Record<string, { width: number; height: number }> = {};
  baseFonts.forEach((baseFont) => {
    container.style.fontFamily = baseFont;
    baseMeasures[baseFont] = {
      width: container.offsetWidth,
      height: container.offsetHeight,
    };
  });

  // 检测目标字体
  testFonts.forEach((font) => {
    let isDetected = false;
    baseFonts.forEach((baseFont) => {
      container.style.fontFamily = `${font}, ${baseFont}`;
      const current = {
        width: container.offsetWidth,
        height: container.offsetHeight,
      };
      const base = baseMeasures[baseFont];
      if (
        base &&
        (current.width !== base.width || current.height !== base.height)
      ) {
        isDetected = true;
      }
    });
    if (isDetected) {
      detectedFonts.push(font);
    }
  });

  document.body.removeChild(container);
  return detectedFonts;
}

/**
 * 获取色域
 */
function getColorGamut(): string {
  const gamuts = ["rec2020", "p3", "srgb"];
  for (const gamut of gamuts) {
    if (window.matchMedia(`(color-gamut: ${gamut})`).matches) {
      return gamut;
    }
  }
  return "unknown";
}

/**
 * 收集所有指纹组件
 */
export async function collectFingerprintComponents(): Promise<FingerprintComponents> {
  // 收集原始数据
  const canvasData = getCanvasFingerprint();
  const webglData = getWebGLFingerprint();
  const audioData = await getAudioFingerprint();
  const fontsList = getFontsList();

  // 哈希敏感数据
  const [canvasHash, webglHash, audioHash, fontsHash] = await Promise.all([
    sha256(canvasData),
    sha256(webglData),
    sha256(audioData),
    sha256(fontsList.join(",")),
  ]);

  // 收集非敏感数据
  const nav = navigator as any;

  return {
    // 已哈希组件
    canvas: canvasHash,
    webgl: webglHash,
    audio: audioHash,
    fonts: fontsHash,

    // 原值组件
    screen: `${screen.width}x${screen.height}x${screen.colorDepth}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    platform: navigator.platform,
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    deviceMemory: nav.deviceMemory || 0,
    colorDepth: screen.colorDepth,
    colorGamut: getColorGamut(),
    touchSupport: "ontouchstart" in window || navigator.maxTouchPoints > 0,
    cookiesEnabled: navigator.cookieEnabled,
  };
}
