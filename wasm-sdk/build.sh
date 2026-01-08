#!/bin/bash

set -e

echo "🔨 构建 WebAssembly 模块..."

# 检查 wasm-pack 是否安装
if ! command -v wasm-pack &> /dev/null; then
    echo "❌ wasm-pack 未安装。正在安装..."
    cargo install wasm-pack
fi

# 构建 WebAssembly
echo "📦 编译 Rust → WASM..."
wasm-pack build --target web --release

# 检查 wasm-opt 是否可用
if command -v wasm-opt &> /dev/null; then
    echo "⚡ 优化 WASM 体积..."
    wasm-opt -Oz \
        --strip-debug \
        --strip-producers \
        --dce \
        -o pkg/behavior_sdk_bg_opt.wasm \
        pkg/behavior_sdk_bg.wasm

    # 计算体积
    ORIGINAL_SIZE=$(wc -c < pkg/behavior_sdk_bg.wasm)
    OPTIMIZED_SIZE=$(wc -c < pkg/behavior_sdk_bg_opt.wasm)
    SAVED=$((ORIGINAL_SIZE - OPTIMIZED_SIZE))
    PERCENT=$((SAVED * 100 / ORIGINAL_SIZE))

    echo "📊 原始大小: $((ORIGINAL_SIZE / 1024)) KB"
    echo "📊 优化后: $((OPTIMIZED_SIZE / 1024)) KB"
    echo "📊 节省: $((SAVED / 1024)) KB ($PERCENT%)"

    # 使用优化版本
    mv pkg/behavior_sdk_bg_opt.wasm pkg/behavior_sdk_bg.wasm
else
    echo "⚠️  wasm-opt 未安装，跳过优化步骤"
    echo "💡 提示: brew install binaryen (macOS)"
fi

# 复制到前端项目
FRONTEND_DIR="../frontend/src/sdk/wasm"
echo "📁 复制到前端项目: $FRONTEND_DIR"

mkdir -p "$FRONTEND_DIR"
cp pkg/behavior_sdk_bg.wasm "$FRONTEND_DIR/"
cp pkg/behavior_sdk.js "$FRONTEND_DIR/"
cp pkg/behavior_sdk.d.ts "$FRONTEND_DIR/"

# 生成版本号（文件 hash）
HASH=$(shasum -a 256 pkg/behavior_sdk_bg.wasm | cut -d ' ' -f 1 | cut -c 1-8)
echo "$HASH" > "$FRONTEND_DIR/version.txt"

echo "✅ 构建完成！WASM 版本: $HASH"
echo "📦 文件位置: $FRONTEND_DIR/behavior_sdk_bg.wasm"

# 显示最终文件大小
FINAL_SIZE=$(wc -c < pkg/behavior_sdk_bg.wasm)
if [ $FINAL_SIZE -lt 512000 ]; then
    echo "✅ WASM 体积合格: $((FINAL_SIZE / 1024)) KB < 500 KB"
else
    echo "⚠️  WASM 体积较大: $((FINAL_SIZE / 1024)) KB > 500 KB"
fi
