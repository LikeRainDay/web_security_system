import { collectFingerprintComponents } from "./fingerprint-components";
import { decryptResponse } from "./encryption";

const STORAGE_KEY = "_fp";
const CONFIDENCE_KEY = "_fp_conf";

interface FingerprintResult {
  fingerprint: string;
  secretKey: string;
  confidence: number;
}

/**
 * 从服务端生成指纹（唯一方式）
 */
async function generateFingerprintFromServer(): Promise<FingerprintResult> {
  // 1. 收集组件（已哈希敏感数据）
  const components = await collectFingerprintComponents();

  // 2. 发送二进制 JSON 到服务端 (Gzip 压缩 + Binary Transport)
  const jsonStr = JSON.stringify(components);
  const enc = new TextEncoder();
  const rawBytes = enc.encode(jsonStr);

  // 使用 CompressionStream 进行 Gzip 压缩
  const stream = new CompressionStream("gzip");
  const writer = stream.writable.getWriter();
  writer.write(rawBytes);
  writer.close();
  const compressedBuffer = await new Response(stream.readable).arrayBuffer();
  const compressedBytes = new Uint8Array(compressedBuffer);

  const response = await fetch("/api/fingerprint/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
    },
    body: compressedBytes,
  });

  if (!response.ok) {
    throw new Error(`Server fingerprint generation failed: ${response.status}`);
  }

  // 4. 读取二进制响应并解密
  const responseBuffer = await response.arrayBuffer();
  const data = await decryptResponse(responseBuffer);

  return {
    fingerprint: data.fingerprint,
    secretKey: data.secretKey, // 获取密钥
    confidence: data.confidence,
  };
}

/**
 * 初始化指纹（必须从服务端获取）
 */
export async function initFingerprint(): Promise<FingerprintResult> {
  // 注意：不再优先使用缓存，因为我们需要获取最新的 session secretKey

  // 1. 从服务端生成指纹（唯一方式，不降级）
  console.log("🌐 Generating fingerprint from server...");
  const result = await generateFingerprintFromServer();

  // 2. 缓存结果 (仅作为备份或离线用途)
  localStorage.setItem(STORAGE_KEY, result.fingerprint);
  localStorage.setItem(CONFIDENCE_KEY, result.confidence.toString());

  console.log(`✅ Fingerprint generated (confidence: ${result.confidence})`);
  return result;
}

/**
 * 获取当前指纹
 */
export function getCurrentFingerprint(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

/**
 * 清除指纹缓存
 */
export function clearFingerprint(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(CONFIDENCE_KEY);
}
