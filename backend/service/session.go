package service

import (
	"context"
	"encoding/json"
	"fmt"
	"safe-backend/model"
	"time"

	"github.com/redis/go-redis/v9"
)

var ctx = context.Background()

// SessionService 会话管理服务
type SessionService struct {
	redis *redis.Client
}

// NewSessionService 创建会话服务
func NewSessionService(redisClient *redis.Client) *SessionService {
	return &SessionService{
		redis: redisClient,
	}
}

// SetSecretKey 存储密钥（1小时过期）
func (s *SessionService) SetSecretKey(fingerprint string, secretKey string) error {
	key := fmt.Sprintf("key:%s", fingerprint)
	return s.redis.Set(ctx, key, secretKey, time.Hour).Err()
}

// GetSecretKey 获取密钥
func (s *SessionService) GetSecretKey(fingerprint string) (string, error) {
	key := fmt.Sprintf("key:%s", fingerprint)
	return s.redis.Get(ctx, key).Result()
}

// SetSeq 设置序列号
func (s *SessionService) SetSeq(pageID string, seq int) error {
	key := fmt.Sprintf("seq:%s", pageID)
	return s.redis.Set(ctx, key, seq, 10*time.Minute).Err()
}

// GetSeq 获取序列号
func (s *SessionService) GetSeq(pageID string) (int, error) {
	key := fmt.Sprintf("seq:%s", pageID)
	val, err := s.redis.Get(ctx, key).Int()
	if err == redis.Nil {
		return 0, nil // 首次访问返回 0
	}
	return val, err
}

// UpdateHeartbeat 更新心跳时间
func (s *SessionService) UpdateHeartbeat(pageID string) error {
	key := fmt.Sprintf("hb:%s", pageID)
	now := time.Now().Unix()
	return s.redis.Set(ctx, key, now, 10*time.Minute).Err()
}

// GetHeartbeat 获取最后心跳时间
func (s *SessionService) GetHeartbeat(pageID string) (int64, error) {
	key := fmt.Sprintf("hb:%s", pageID)
	val, err := s.redis.Get(ctx, key).Int64()
	if err == redis.Nil {
		return 0, nil
	}
	return val, err
}

// AddToBlacklist 添加到黑名单
func (s *SessionService) AddToBlacklist(fingerprint string, reason string) error {
	key := fmt.Sprintf("blacklist:%s", fingerprint)
	data := map[string]interface{}{
		"reason":    reason,
		"timestamp": time.Now().Unix(),
	}
	return s.redis.HSet(ctx, key, data).Err()
}

// IsBlacklisted 检查是否在黑名单
func (s *SessionService) IsBlacklisted(fingerprint string) bool {
	key := fmt.Sprintf("blacklist:%s", fingerprint)
	exists, err := s.redis.Exists(ctx, key).Result()
	return err == nil && exists > 0
}

// CheckAndMarkNonce 检查 nonce 是否已使用，并标记为已使用
// 返回 true 表示 nonce 未使用过（可以继续）
// 返回 false 表示 nonce 已被使用（重放攻击）
func (s *SessionService) CheckAndMarkNonce(nonce string) bool {
	key := fmt.Sprintf("nonce:%s", nonce)

	// 使用 SetNX（SET if Not eXists）原子操作
	// 如果 key 不存在，设置成功返回 true
	// 如果 key 已存在，设置失败返回 false
	result, err := s.redis.SetNX(ctx, key, "used", 5*time.Minute).Result()

	if err != nil {
		// 发生错误时，为了安全起见，拒绝请求
		return false
	}

	return result // true = 首次使用，false = 已被使用
}

// StoreFingerprint 存储指纹及其组件
func (s *SessionService) StoreFingerprint(fingerprint string, components *model.FingerprintComponents) error {
	key := fmt.Sprintf("fp:data:%s", fingerprint)

	// 存储组件（设置 24 小时过期）
	data, err := json.Marshal(components)
	if err != nil {
		return err
	}

	return s.redis.Set(ctx, key, data, 24*time.Hour).Err()
}

// GetFingerprintComponents 获取指纹组件
func (s *SessionService) GetFingerprintComponents(fingerprint string) (*model.FingerprintComponents, error) {
	key := fmt.Sprintf("fp:data:%s", fingerprint)

	data, err := s.redis.Get(ctx, key).Result()
	if err != nil {
		return nil, err
	}

	var components model.FingerprintComponents
	if err := json.Unmarshal([]byte(data), &components); err != nil {
		return nil, err
	}

	return &components, nil
}
