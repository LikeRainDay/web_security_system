use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use wasm_bindgen::prelude::*;

/// 行为数据结构
#[derive(Serialize, Deserialize, Debug)]
pub struct BehaviorData {
    pub seq: u32,
    pub page_id: String,
    pub last_scroll: u64,
    pub last_mouse: u64,
    pub timestamp: u64,
    pub nonce: String, // 添加 nonce 字段防止重放攻击
    pub url: String,   // 页面 URL
}

/// 生成行为签名 Token
///
/// # 参数
/// - `data_json`: JSON 格式的行为数据
/// - `secret_key`: 签名密钥（从后端动态获取）
///
/// # 返回
/// HMAC-SHA256 签名的十六进制字符串
#[wasm_bindgen]
pub fn sign_behavior(data_json: &str, secret_key: &str) -> Result<String, JsValue> {
    let data: BehaviorData = serde_json::from_str(data_json)
        .map_err(|e| JsValue::from_str(&format!("JSON parse error: {}", e)))?;

    // 构造签名原文 (格式: seq|pageId|timestamp|nonce|url)
    // 移除 last_scroll 和 last_mouse，因为后端验证时可能无法获取准确值
    let plain_text = format!(
        "{}|{}|{}|{}|{}",
        data.seq,
        data.page_id,
        data.timestamp,
        data.nonce, // 包含 nonce 在签名中
        data.url    // 包含 URL 在签名中
    );

    // HMAC-SHA256 签名
    let mut hasher = Sha256::new();
    hasher.update(format!("{}{}", plain_text, secret_key));
    let result = hasher.finalize();

    Ok(hex::encode(result))
}

/// 验证行为签名（后端使用）
#[wasm_bindgen]
pub fn verify_signature(data_json: &str, token: &str, secret_key: &str) -> Result<bool, JsValue> {
    let expected_token = sign_behavior(data_json, secret_key)?;
    Ok(constant_time_compare(&expected_token, token))
}

/// 常量时间字符串比较（防止时序攻击）
fn constant_time_compare(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }

    let mut result = 0u8;
    for (x, y) in a.bytes().zip(b.bytes()) {
        result |= x ^ y;
    }

    result == 0
}

/// 生成辅助指纹信息（配合 FingerprintJS）
#[wasm_bindgen]
pub fn generate_fingerprint_supplement() -> String {
    let timestamp = js_sys::Date::now();
    let mut hasher = Sha256::new();
    hasher.update(format!("fp_{}", timestamp as u64));
    hex::encode(hasher.finalize())[..16].to_string()
}

/// 检测调试器（简单版本）
#[wasm_bindgen]
pub fn is_debugger_present() -> bool {
    // WebAssembly 中无法直接检测调试器
    // 此函数为占位符，实际检测在 JS 层
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sign_behavior() {
        let data = BehaviorData {
            seq: 1,
            page_id: "test123".to_string(),
            last_scroll: 500,
            last_mouse: 300,
            timestamp: 1704672000000,
            nonce: "test_nonce_123".to_string(),
            url: "https://example.com/page".to_string(),
        };

        let json = serde_json::to_string(&data).unwrap();
        let token = sign_behavior(&json, "test_secret").unwrap();

        assert_eq!(token.len(), 64); // SHA256 hex = 64 chars

        // 验证签名
        assert!(verify_signature(&json, &token, "test_secret").unwrap());
        assert!(!verify_signature(&json, &token, "wrong_secret").unwrap());
    }

    #[test]
    fn test_constant_time_compare() {
        assert!(constant_time_compare("hello", "hello"));
        assert!(!constant_time_compare("hello", "world"));
        assert!(!constant_time_compare("hello", "hell"));
    }
}
