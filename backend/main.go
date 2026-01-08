package main

import (
	"bufio"
	"context"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"

	"safe-backend/handler"
	"safe-backend/middleware"
	"safe-backend/model"
	"safe-backend/service"
	"safe-backend/utils"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

// context for Redis operations
var ctx = context.Background()

var (
	redisClient        *redis.Client
	sessionService     *service.SessionService
	riskEngine         *service.RiskEngine
	behaviorCheck      *middleware.BehaviorCheck
	fingerprintHandler *handler.FingerprintHandler
)

func main() {
	// 加载环境变量
	loadEnv()

	// 初始化 Redis
	initRedis()

	// 初始化服务
	sessionService = service.NewSessionService(redisClient)
	riskEngine = service.NewRiskEngine(sessionService)
	behaviorCheck = middleware.NewBehaviorCheck(sessionService, riskEngine, true)

	// 初始化 Handler
	fingerprintHandler = handler.NewFingerprintHandler(sessionService)

	// 创建 Gin 路由
	r := gin.Default()

	// 配置 CORS
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173", "http://localhost:3000"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"*"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	// 路由
	setupRoutes(r)

	// 启动服务器
	log.Println("🚀 服务器启动在 http://localhost:8080")
	if err := r.Run(":8080"); err != nil {
		log.Fatal("服务器启动失败:", err)
	}
}

// loadEnv 加载 .env 文件
func loadEnv() {
	file, err := os.Open(".env")
	if err != nil {
		if os.IsNotExist(err) {
			return // 文件不存在则忽略
		}
		log.Fatal("Error loading .env file")
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := scanner.Text()
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			key := strings.TrimSpace(parts[0])
			value := strings.TrimSpace(parts[1])
			if os.Getenv(key) == "" {
				os.Setenv(key, value)
			}
		}
	}
}

// initRedis 初始化 Redis
func initRedis() {
	addr := os.Getenv("REDIS_ADDR")
	if addr == "" {
		addr = "localhost:6379" // 默认值
	}

	password := os.Getenv("REDIS_PASSWORD")

	dbStr := os.Getenv("REDIS_DB")
	db := 0
	if dbStr != "" {
		if val, err := strconv.Atoi(dbStr); err == nil {
			db = val
		}
	}

	redisClient = redis.NewClient(&redis.Options{
		Addr:     addr,
		Password: password,
		DB:       db,
	})

	// 测试连接
	if err := redisClient.Ping(ctx).Err(); err != nil {
		log.Printf("❌ Redis 连接失败 (Addr: %s): %v", addr, err)
		log.Fatal("Redis connection failed")
	}

	log.Println("✅ Redis 连接成功")
}

// setupRoutes 设置路由
func setupRoutes(r *gin.Engine) {
	// 健康检查
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status": "ok",
			"redis":  redisClient.Ping(ctx).Err() == nil,
		})
	})

	// API 路由组
	api := r.Group("/api")
	{
		// 初始化接口（无需验证）
		api.POST("/init", handleInit)

		// 指纹生成接口（无需验证）
		api.POST("/fingerprint/generate", fingerprintHandler.GenerateFingerprint)
		api.GET("/fingerprint/:fingerprint", fingerprintHandler.GetFingerprint)

		// 需要风控验证的接口
		protected := api.Group("", behaviorCheck.Verify())
		{
			// 核心业务接口
			protected.POST("/v4/feed", handleFeed)
		}
	}
}

// handleInit 初始化接口
func handleInit(c *gin.Context) {
	var req model.InitRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	// 生成签名密钥
	secretKey := utils.GenerateSecretKey()

	// 存储到 Redis（1小时过期）
	if err := sessionService.SetSecretKey(req.Fingerprint, secretKey); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to store key"})
		return
	}

	log.Printf("🔑 生成密钥: fingerprint=%s, key=%s...", req.Fingerprint, secretKey[:16])

	c.JSON(http.StatusOK, model.InitResponse{
		SecretKey: secretKey,
		Success:   true,
	})
}

// handleFeed 核心业务接口
func handleFeed(c *gin.Context) {
	// 从上下文获取风险评分
	riskScore, _ := c.Get("riskScore")
	fingerprint, _ := c.Get("fingerprint")

	log.Printf("📊 Feed 请求: fingerprint=%s, risk=%+v", fingerprint, riskScore)

	// 模拟返回数据
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": map[string]interface{}{
			"items": []string{"item1", "item2", "item3"},
			"total": 3,
		},
		"riskScore": riskScore,
	})
}
