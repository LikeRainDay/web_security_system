package utils

import (
	"fmt"
	"sort"
	"strings"

	"safe-backend/model"
)

/**
 * 生成指纹（参考 FingerprintJS 原理）
 * 使用组件标准化 + MurmurHash3 x64hash128
 */
func GenerateFingerprint(components *model.FingerprintComponents) string {
	// 1. 标准化组件为字符串（按字母顺序）
	canonical := componentsToCanonicalString(components)

	// 2. 使用 MurmurHash3 128-bit 生成哈希（对标 FingerprintJS）
	// 使用固定种子 0
	fingerprint := MurmurHash3_128([]byte(canonical), 0)

	return fingerprint
}

/**
 * 将组件转换为规范字符串
 * 参考 FingerprintJS 的 componentsToCanonicalString
 */
func componentsToCanonicalString(c *model.FingerprintComponents) string {
	// 创建键值对
	pairs := make(map[string]string)

	// 已哈希组件
	pairs["canvas"] = c.Canvas
	pairs["webgl"] = c.WebGL
	pairs["audio"] = c.Audio
	pairs["fonts"] = c.Fonts

	// 原值组件
	pairs["screen"] = c.Screen
	pairs["timezone"] = c.Timezone
	pairs["language"] = c.Language
	pairs["platform"] = c.Platform
	pairs["hardwareConcurrency"] = fmt.Sprintf("%d", c.HardwareConcurrency)
	pairs["deviceMemory"] = fmt.Sprintf("%d", c.DeviceMemory)
	pairs["colorDepth"] = fmt.Sprintf("%d", c.ColorDepth)
	pairs["colorGamut"] = c.ColorGamut
	pairs["touchSupport"] = fmt.Sprintf("%t", c.TouchSupport)
	pairs["cookiesEnabled"] = fmt.Sprintf("%t", c.CookiesEnabled)

	// 按字母顺序排序键
	keys := make([]string, 0, len(pairs))
	for k := range pairs {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	// 构建规范字符串 (格式: key1:value1|key2:value2|...)
	var parts []string
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s:%s", k, pairs[k]))
	}

	return strings.Join(parts, "|")
}

/**
 * 计算置信度分数
 * 参考 FingerprintJS 的 confidence 计算
 */
func CalculateConfidence(components *model.FingerprintComponents) float64 {
	platform := strings.ToLower(components.Platform)

	// 根据平台计算置信度
	switch {
	case strings.Contains(platform, "android"):
		return 0.4 // Android 设备多样性高
	case strings.Contains(platform, "iphone") || strings.Contains(platform, "ipad"):
		return 0.5 // iOS 设备
	case strings.Contains(platform, "mac"):
		return 0.5 // macOS 设备
	case strings.Contains(platform, "win"):
		return 0.6 // Windows 设备种类多
	case strings.Contains(platform, "linux"):
		return 0.7 // Desktop Linux 较少见
	default:
		return 0.5 // 默认值
	}
}
