package middleware

import (
	"log"
	"net/http"
	"safe-backend/model"
	"safe-backend/service"
	"safe-backend/utils"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

// BehaviorCheck 行为校验中间件
type BehaviorCheck struct {
	sessionService *service.SessionService
	riskEngine     *service.RiskEngine
	debug          bool
}

// NewBehaviorCheck 创建中间件
func NewBehaviorCheck(
	sessionService *service.SessionService,
	riskEngine *service.RiskEngine,
	debug bool,
) *BehaviorCheck {
	return &BehaviorCheck{
		sessionService: sessionService,
		riskEngine:     riskEngine,
		debug:          debug,
	}
}

// Verify 验证行为
func (b *BehaviorCheck) Verify() gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. 读取安全头（x-sec-* 命名空间）
		token := c.GetHeader("x-sec-token")
		seqStr := c.GetHeader("x-sec-seq")
		fingerprint := c.GetHeader("x-sec-fp")
		nonce := c.GetHeader("x-sec-nonce")
		timestampStr := c.GetHeader("x-sec-ts")
		pageID := c.GetHeader("x-sec-pid")
		version := c.GetHeader("x-sec-v")

		// 2. 检查必要的头部
		if token == "" || seqStr == "" || fingerprint == "" || nonce == "" || timestampStr == "" || pageID == "" {
			b.abort(c, http.StatusForbidden, "missing security headers")
			return
		}

		// 3. 记录 SDK 版本（可选）
		if b.debug && version != "" {
			b.logDebug("Request from SDK v%s", version)
		}

		// 4. 检查 nonce 是否已被使用（防重放攻击）
		if !b.sessionService.CheckAndMarkNonce(nonce) {
			b.logDebug("Nonce already used: %s (replay attack detected)", nonce)
			b.abort(c, http.StatusForbidden, "nonce已被使用，可能是重放攻击")
			return
		}

		// 5. 验证时间戳
		timestamp, err := strconv.ParseInt(timestampStr, 10, 64)
		if err != nil {
			b.abort(c, http.StatusForbidden, "invalid timestamp")
			return
		}

		now := time.Now().UnixMilli()
		timeDiff := now - timestamp

		// 时间差不能超过 5 分钟
		if timeDiff < 0 || timeDiff > 5*60*1000 {
			b.abort(c, http.StatusForbidden, "request expired")
			return
		}

		// 6. 获取 secret key
		secretKey, err := b.sessionService.GetSecretKey(fingerprint)
		if err != nil {
			b.abort(c, http.StatusForbidden, "invalid session")
			return
		}

		// 7. 解析请求体获取行为数据
		var requestData map[string]interface{}
		if err := c.ShouldBindJSON(&requestData); err != nil {
			// 如果没有 body，使用默认值
			requestData = make(map[string]interface{})
		}

		// 8. 构造行为数据用于签名验证
		seq, _ := strconv.Atoi(seqStr)
		behaviorData := &model.BehaviorData{
			Seq:        seq,
			PageID:     pageID,
			Timestamp:  timestamp,
			Nonce:      nonce,
			URL:        c.Request.URL.Path, // 使用请求路径
			LastScroll: 0,                  // 从请求中提取
			LastMouse:  0,                  // 从请求中提取
		}

		// 如果 body 中有行为数据，使用它
		if lastScroll, ok := requestData["lastScroll"].(float64); ok {
			behaviorData.LastScroll = int64(lastScroll)
		}
		if lastMouse, ok := requestData["lastMouse"].(float64); ok {
			behaviorData.LastMouse = int64(lastMouse)
		}

		// 9. 验证签名
		expectedToken := utils.SignBehavior(behaviorData, secretKey)
		if token != expectedToken {
			b.abort(c, http.StatusForbidden, "invalid signature")
			return
		}

		// 10. 更新序列号
		if err := b.sessionService.SetSeq(pageID, seq); err != nil {
			b.logDebug("Failed to update sequence: %v", err)
		}

		// 11. 风险评分
		riskScore := b.riskEngine.CalculateRisk(
			fingerprint,
			seq,
			behaviorData.LastScroll,
			behaviorData.LastMouse,
		)

		// 检查是否应该拦截
		if b.riskEngine.ShouldBlock(riskScore) {
			b.logDebug("Blocked by risk engine: %+v", riskScore)
			c.JSON(http.StatusForbidden, gin.H{
				"error": "risk_too_high",
				"score": riskScore,
			})
			c.Abort()
			return
		}

		// 12. 存储到上下文供后续使用
		c.Set("fingerprint", fingerprint)
		c.Set("pageID", pageID)
		c.Set("seq", seq)
		c.Set("riskScore", riskScore)

		b.logDebug("✅ Request verified: fp=%s, seq=%d, risk=%+v",
			fingerprint, seq, riskScore)

		c.Next()
	}
}

// abort 中止请求并返回错误
func (b *BehaviorCheck) abort(c *gin.Context, code int, message string) {
	c.JSON(code, gin.H{"error": message})
	c.Abort()
}

// logDebug 输出调试日志
func (b *BehaviorCheck) logDebug(format string, args ...interface{}) {
	if b.debug {
		log.Printf("[BehaviorCheck] "+format, args...)
	}
}
