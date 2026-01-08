package model

// FingerprintComponents 指纹组件（从客户端接收）
type FingerprintComponents struct {
	// 已哈希的敏感组件
	Canvas string `json:"canvas"`
	WebGL  string `json:"webgl"`
	Audio  string `json:"audio"`
	Fonts  string `json:"fonts"`

	// 非敏感组件
	Screen              string `json:"screen"`
	Timezone            string `json:"timezone"`
	Language            string `json:"language"`
	Platform            string `json:"platform"`
	HardwareConcurrency int    `json:"hardwareConcurrency"`
	DeviceMemory        int    `json:"deviceMemory"`
	ColorDepth          int    `json:"colorDepth"`
	ColorGamut          string `json:"colorGamut"`
	TouchSupport        bool   `json:"touchSupport"`
	CookiesEnabled      bool   `json:"cookiesEnabled"`
}

// FingerprintResponse 指纹生成响应
type FingerprintResponse struct {
	Fingerprint string  `json:"fingerprint"` // 最终的 visitorId
	SecretKey   string  `json:"secretKey"`   // 会话密钥 (新增)
	Confidence  float64 `json:"confidence"`  // 置信度分数 (0-1)
	Version     string  `json:"version"`     // 算法版本
}
