package utils

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"safe-backend/model"
)

// GenerateSecretKey 生成签名密钥
func GenerateSecretKey() string {
	bytes := make([]byte, 32)
	rand.Read(bytes)
	return hex.EncodeToString(bytes)
}

// SignBehavior 生成行为签名
func SignBehavior(data *model.BehaviorData, secretKey string) string {
	// 构造签名原文 (格式: seq|page_id|timestamp|nonce|url)
	// 移除 LastScroll 和 LastMouse，保持与前端一致
	plainText := fmt.Sprintf("%d|%s|%d|%s|%s",
		data.Seq,
		data.PageID,
		data.Timestamp,
		data.Nonce,
		data.URL,
	)
	fmt.Println("Backend SignBehavior PlainText:", plainText)

	// HMAC-SHA256 签名
	combined := plainText + secretKey
	hash := sha256.Sum256([]byte(combined))
	return hex.EncodeToString(hash[:])
}

// VerifySignature 验证签名（常量时间比较）
func VerifySignature(data *model.BehaviorData, token string, secretKey string) bool {
	expectedToken := SignBehavior(data, secretKey)
	return ConstantTimeCompare(expectedToken, token)
}

// ConstantTimeCompare 常量时间字符串比较（防止时序攻击）
func ConstantTimeCompare(a, b string) bool {
	if len(a) != len(b) {
		return false
	}

	var result byte = 0
	for i := 0; i < len(a); i++ {
		result |= a[i] ^ b[i]
	}

	return result == 0
}

// ParseBehaviorData 从 JSON 解析行为数据
func ParseBehaviorData(jsonStr string) (*model.BehaviorData, error) {
	var data model.BehaviorData
	err := json.Unmarshal([]byte(jsonStr), &data)
	if err != nil {
		return nil, err
	}
	return &data, nil
}

// PreSharedKey 用于前端首次握手的预共享密钥 (32 bytes for AES-256)
// 在生产环境中，应该通过更安全的方式分发或定期轮换
const PreSharedKey = "safe-project-psk-2024-secure-key"

// DecryptPayload 使用预共享密钥解密前端载荷 (AES-CBC)
// 输入: 加密后的字节切片 (Ciphertext)
// 输出: 解密后的 JSON 字节切片
func DecryptPayload(encryptedData []byte) ([]byte, error) {
	key := []byte(PreSharedKey)
	if len(encryptedData) < aes.BlockSize {
		return nil, errors.New("ciphertext too short")
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}

	// IV 是前 16 字节
	iv := encryptedData[:aes.BlockSize]
	ciphertext := encryptedData[aes.BlockSize:]

	if len(ciphertext)%aes.BlockSize != 0 {
		return nil, errors.New("ciphertext is not a multiple of the block size")
	}

	mode := cipher.NewCBCDecrypter(block, iv)
	decrypted := make([]byte, len(ciphertext))
	mode.CryptBlocks(decrypted, ciphertext)

	// Assuming PKCS7 unpadding is required
	unpadded, err := pkcs7Unpad(decrypted, aes.BlockSize)
	if err != nil {
		return nil, fmt.Errorf("PKCS7 unpadding failed: %w", err)
	}

	return unpadded, nil
}

// EncryptResponse 使用预共享密钥加密响应数据 (AES-CBC)
// 输入: 任意对象 (将被 JSON 序列化)
// 输出: IV + Ciphertext 字节切片
func EncryptResponse(data interface{}) ([]byte, error) {
	jsonData, err := json.Marshal(data)
	if err != nil {
		return nil, err
	}

	key := []byte(PreSharedKey)
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}

	// 补码 (PKCS7 Padding)
	padding := aes.BlockSize - len(jsonData)%aes.BlockSize
	padtext := bytes.Repeat([]byte{byte(padding)}, padding)
	plaintext := append(jsonData, padtext...)

	// 生成随机 IV
	ciphertext := make([]byte, aes.BlockSize+len(plaintext))
	iv := ciphertext[:aes.BlockSize]
	if _, err := io.ReadFull(rand.Reader, iv); err != nil {
		return nil, err
	}

	mode := cipher.NewCBCEncrypter(block, iv)
	mode.CryptBlocks(ciphertext[aes.BlockSize:], plaintext)

	return ciphertext, nil
}

// pkcs7Unpad removes PKCS7 padding from a decrypted plaintext.
func pkcs7Unpad(data []byte, blockSize int) ([]byte, error) {
	if len(data) == 0 {
		return nil, errors.New("pkcs7: data is empty")
	}
	if len(data)%blockSize != 0 {
		return nil, errors.New("pkcs7: data is not block-aligned")
	}
	padding := int(data[len(data)-1])
	if padding == 0 || padding > blockSize {
		return nil, errors.New("pkcs7: invalid padding byte")
	}
	for i := 0; i < padding; i++ {
		if data[len(data)-1-i] != byte(padding) {
			return nil, errors.New("pkcs7: invalid padding")
		}
	}
	return data[:len(data)-padding], nil
}
