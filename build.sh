#!/bin/bash

echo "========================================"
echo "  订单管理系统 - 打包工具"
echo "========================================"
echo ""

# 检查 node_modules
if [ ! -d "node_modules" ]; then
    echo "[1/3] 安装依赖..."
    npm install
    if [ $? -ne 0 ]; then
        echo "错误: 依赖安装失败"
        exit 1
    fi
else
    echo "[1/3] 依赖已安装，跳过..."
fi

echo ""
echo "[2/3] 清理旧的打包文件..."
if [ -d "dist" ]; then
    rm -rf dist
fi

echo ""
echo "[3/3] 开始打包..."
echo "这可能需要几分钟，请耐心等待..."
echo ""

# 检测操作系统
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    npm run build:mac
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    npm run build:linux
else
    echo "未知操作系统，尝试通用打包..."
    npm run build
fi

if [ $? -ne 0 ]; then
    echo ""
    echo "========================================"
    echo "  打包失败！"
    echo "========================================"
    echo ""
    echo "常见问题："
    echo "1. 确保已安装 Node.js"
    echo "2. 检查网络连接（首次打包需下载 Electron）"
    echo "3. 查看上方错误信息"
    echo ""
    exit 1
fi

echo ""
echo "========================================"
echo "  打包成功！"
echo "========================================"
echo ""
echo "生成的文件位置: dist/"
echo ""
ls -lh dist/
echo ""
echo "打包完成！"
