export const PSK = "safe-project-psk-2024-secure-key"; // 32 bytes (removed !!)

async function getCryptoKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = enc.encode(secret);
  return crypto.subtle.importKey(
    "raw",
    keyMaterial,
    { name: "AES-CBC" },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptPayload(data: any): Promise<Uint8Array> {
  const jsonStr = JSON.stringify(data);
  const enc = new TextEncoder();
  const encodedData = enc.encode(jsonStr);

  const key = await getCryptoKey(PSK);
  // IV 必须是 16 字节
  const iv = crypto.getRandomValues(new Uint8Array(16));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-CBC", iv: iv },
    key,
    encodedData
  );

  // 拼接 IV + 密文
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);

  return combined;
}

export async function decryptResponse(buffer: ArrayBuffer): Promise<any> {
  const combined = new Uint8Array(buffer);
  if (combined.byteLength < 16) {
    throw new Error("Response too short");
  }

  // 提取 IV (前16字节)
  const iv = combined.slice(0, 16);
  const ciphertext = combined.slice(16);

  const key = await getCryptoKey(PSK);

  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-CBC", iv: iv },
      key,
      ciphertext
    );

    // 手动去除 PKCS7 填充
    const decryptedBytes = new Uint8Array(decrypted);
    const padding = decryptedBytes[decryptedBytes.length - 1];

    // 简单校验 padding 合法性
    if (padding > 0 && padding <= 16) {
      // 截断
      const unpadded = decryptedBytes.slice(0, decryptedBytes.length - padding);
      const dec = new TextDecoder();
      return JSON.parse(dec.decode(unpadded));
    } else {
      // 可能是异常或者是刚好没填充
      const dec = new TextDecoder();
      return JSON.parse(dec.decode(decrypted));
    }
  } catch (e) {
    console.error("Decryption failed:", e);
    throw new Error("Failed to decrypt server response");
  }
}

// 移除 arrayBufferToBase64 辅助函数，不再需要
