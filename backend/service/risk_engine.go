package service

import (
	"safe-backend/model"
)

// RiskEngine 风险评分引擎
type RiskEngine struct {
	sessionService *SessionService
}

// NewRiskEngine 创建风险引擎
func NewRiskEngine(sessionService *SessionService) *RiskEngine {
	return &RiskEngine{
		sessionService: sessionService,
	}
}

// CalculateRisk 计算风险评分
func (r *RiskEngine) CalculateRisk(
	fingerprint string,
	seq int,
	lastScroll int64,
	lastMouse int64,
) model.RiskScore {
	score := 0
	reasons := []string{}

	// 规则 1: 检查黑名单
	if r.sessionService.IsBlacklisted(fingerprint) {
		score += 100
		reasons = append(reasons, "指纹在黑名单中")
		return model.RiskScore{
			Score:   score,
			Risk:    "high",
			Allowed: false,
			Reason:  reasons,
		}
	}

	// 规则 2: 长时间无交互
	if lastScroll > 60000 || lastMouse > 60000 {
		score += 30
		reasons = append(reasons, "长时间无用户交互")
	}

	// 规则 3: 请求频率异常
	if seq > 100 {
		score += 20
		reasons = append(reasons, "请求频率异常")
	}

	// 规则 4: 鼠标和滚动都异常（可能是自动化）
	if lastScroll > 60000 && lastMouse > 60000 {
		score += 40
		reasons = append(reasons, "疑似自动化工具")
	}

	// 风险等级判定
	risk := "low"
	allowed := true

	if score >= 70 {
		risk = "high"
		allowed = false
	} else if score >= 40 {
		risk = "medium"
	}

	return model.RiskScore{
		Score:   score,
		Risk:    risk,
		Allowed: allowed,
		Reason:  reasons,
	}
}

// ShouldBlock 判断是否应该拦截
func (r *RiskEngine) ShouldBlock(riskScore model.RiskScore) bool {
	return !riskScore.Allowed
}
