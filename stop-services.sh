#!/bin/bash

# 停止所有服务

echo "🛑 停止安全系统服务..."

# 读取 PID 文件
if [ -f "logs/backend.pid" ]; then
    BACKEND_PID=$(cat logs/backend.pid)
    echo "停止后端服务 (PID: $BACKEND_PID)..."
    kill $BACKEND_PID 2>/dev/null && echo "✅ 后端已停止" || echo "⚠️  后端进程不存在"
    rm logs/backend.pid
fi

if [ -f "logs/frontend.pid" ]; then
    FRONTEND_PID=$(cat logs/frontend.pid)
    echo "停止前端服务 (PID: $FRONTEND_PID)..."
    kill $FRONTEND_PID 2>/dev/null && echo "✅ 前端已停止" || echo "⚠️  前端进程不存在"
    rm logs/frontend.pid
fi

# 停止 Redis
echo "停止 Redis..."
if command -v redis-cli &> /dev/null; then
    redis-cli shutdown 2>/dev/null && echo "✅ Redis 已停止" || echo "⚠️  Redis 未运行"
else
    echo "⚠️  redis-cli 未安装"
fi

echo ""
echo "✅ 所有服务已停止"
