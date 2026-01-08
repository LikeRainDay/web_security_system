package model

// BehaviorData 行为数据结构
type BehaviorData struct {
	Seq        int    `json:"seq"`
	PageID     string `json:"page_id"`
	LastScroll int64  `json:"last_scroll"`
	LastMouse  int64  `json:"last_mouse"`
	Timestamp  int64  `json:"timestamp"`
	Nonce      string `json:"nonce"` // 随机数，防止重放攻击
	URL        string `json:"url"`   // 页面 URL，用于审计和风控
}

// InitRequest 初始化请求
type InitRequest struct {
	Fingerprint string `json:"fingerprint" binding:"required"`
}

// InitResponse 初始化响应
type InitResponse struct {
	SecretKey string `json:"secretKey"`
	Success   bool   `json:"success"`
}

// HeartbeatRequest 心跳请求
type HeartbeatRequest struct {
	PageID    string `json:"pageId"`
	Timestamp int64  `json:"timestamp"`
}

// RiskScore 风险评分
type RiskScore struct {
	Score   int      `json:"score"`
	Risk    string   `json:"risk"`
	Allowed bool     `json:"allowed"`
	Reason  []string `json:"reason,omitempty"`
}
