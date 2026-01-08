#!/bin/bash

echo "🚀 启动网站安全系统"
echo "===================="

# 构建 WASM (如果需要)
if [ ! -f "frontend/src/sdk/wasm/behavior_sdk_bg.wasm" ]; then
    echo ""
    echo "2. 构建 WebAssembly..."
    cd wasm-sdk
    ./build.sh
    cd ..
else
    echo ""
    echo "2. WebAssembly 已构建"
fi

# 启动后端
echo ""
echo "3. 启动后端服务 (http://localhost:8080)..."
cd backend
go run main.go > ../logs/backend.log 2>&1 &
BACKEND_PID=$!
cd ..
echo "✅ 后端 PID: $BACKEND_PID"

# 等待后端启动
sleep 3

# 启动前端
echo ""
echo "4. 启动前端服务 (http://localhost:5173)..."
cd frontend
npm run dev > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..
echo "✅ 前端 PID: $FRONTEND_PID"

echo ""
echo "===================="
echo "✅ 系统启动完成！"
echo ""
echo "📊 访问地址:"
echo "   前端: http://localhost:5173"
echo "   后端: http://localhost:8080"
echo "   健康检查: http://localhost:8080/health"
echo ""
echo "📝 日志文件:"
echo "   后端: logs/backend.log"
echo "   前端: logs/frontend.log"
echo ""
echo "🛑 停止服务:"
echo "   kill $BACKEND_PID $FRONTEND_PID"
echo "   或者使用: ./stop.sh"
echo ""
