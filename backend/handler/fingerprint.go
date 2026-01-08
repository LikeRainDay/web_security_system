package handler

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"io"
	"net/http"
	"safe-backend/model"
	"safe-backend/service"
	"safe-backend/utils"

	"github.com/gin-gonic/gin"
)

// FingerprintHandler 指纹处理器
type FingerprintHandler struct {
	sessionService *service.SessionService
}

// NewFingerprintHandler 创建指纹处理器
func NewFingerprintHandler(sessionService *service.SessionService) *FingerprintHandler {
	return &FingerprintHandler{
		sessionService: sessionService,
	}
}

// GenerateFingerprint 生成指纹
// POST /api/fingerprint/generate
func (h *FingerprintHandler) GenerateFingerprint(c *gin.Context) {
	// 1. 读取原始二进制数据 (Gzip Compressed JSON)
	compressedData, err := c.GetRawData()
	if err != nil || len(compressedData) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Empty payload"})
		return
	}

	// 2. Gzip 解压
	gzipReader, err := gzip.NewReader(bytes.NewReader(compressedData))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Gzip decompression failed"})
		return
	}
	defer gzipReader.Close()

	decompressedData, err := io.ReadAll(gzipReader)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Read decompressed data failed"})
		return
	}

	// 3. 解析 JSON
	var components model.FingerprintComponents
	if err := json.Unmarshal(decompressedData, &components); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid JSON payload"})
		return
	}

	// 4. 生成指纹 (使用 Canvas + WebGL + Audio 哈希组合)
	fingerprint := utils.GenerateFingerprint(&components)

	// 计算置信度
	confidence := utils.CalculateConfidence(&components)

	// 5. 生成 Session Secret Key
	secretKey := utils.GenerateSecretKey()

	// 6. 存储 Session
	if err := h.sessionService.SetSecretKey(fingerprint, secretKey); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Session storage failed"})
		return
	}

	// 7. 构造响应对象
	resp := model.FingerprintResponse{
		Fingerprint: fingerprint,
		SecretKey:   secretKey,
		Confidence:  confidence,
		Version:     "1.0.0",
	}

	// 8. 加密响应
	encryptedResp, err := utils.EncryptResponse(resp)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Response encryption failed"})
		return
	}

	// 9. 返回二进制流
	c.Data(http.StatusOK, "application/octet-stream", encryptedResp)
}

// GetFingerprint 获取已存储的指纹信息
// GET /api/fingerprint/:fingerprint
func (h *FingerprintHandler) GetFingerprint(c *gin.Context) {
	fingerprint := c.Param("fingerprint")

	components, err := h.sessionService.GetFingerprintComponents(fingerprint)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "fingerprint not found"})
		return
	}

	confidence := utils.CalculateConfidence(components)

	c.JSON(http.StatusOK, gin.H{
		"fingerprint": fingerprint,
		"confidence":  confidence,
		"components":  components,
	})
}
