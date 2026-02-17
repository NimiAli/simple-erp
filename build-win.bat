@echo off
chcp 65001 >nul
echo ========================================
echo   订单管理系统 - Windows 打包工具
echo ========================================
echo.
echo 重要提示：
echo 1. 请确保已关闭杀毒软件（尤其是实时保护）
echo 2. 首次打包需要下载约100MB文件，请耐心等待
echo 3. 如遇到错误，请查看 TROUBLESHOOTING.md 文档
echo.
pause

:: 检查 node_modules
if not exist "node_modules\" (
    echo [1/3] 安装依赖...
    call npm install
    if errorlevel 1 (
        echo.
        echo ========================================
        echo   依赖安装失败！
        echo ========================================
        echo.
        echo 可能的原因：
        echo 1. 网络问题 - 请检查网络连接
        echo 2. npm 配置问题 - 尝试设置国内镜像：
        echo    npm config set registry https://registry.npmmirror.com
        echo.
        pause
        exit /b 1
    )
) else (
    echo [1/3] 依赖已安装，跳过...
)

echo.
echo [2/3] 清理旧的打包文件...
if exist "dist\" (
    rmdir /s /q dist
)

echo.
echo [3/3] 开始打包 Windows 版本...
echo.
echo 正在打包，这可能需要 5-10 分钟...
echo 请勿关闭此窗口，也不要操作项目文件夹
echo.
call npm run build:win

if errorlevel 1 (
    echo.
    echo ========================================
    echo   打包失败！
    echo ========================================
    echo.
    echo 最常见的原因是杀毒软件拦截 app-builder.exe
    echo.
    echo 解决方案：
    echo 1. 关闭 Windows Defender 实时保护
    echo    Windows 安全中心 - 病毒和威胁防护 - 管理设置 - 关闭实时保护
    echo.
    echo 2. 关闭第三方杀毒软件（360、火绒等）
    echo.
    echo 3. 添加白名单：将 node_modules\app-builder-bin\ 文件夹添加到排除项
    echo.
    echo 4. 以管理员身份运行此脚本
    echo.
    echo 详细解决方案请查看 TROUBLESHOOTING.md 文档
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   打包成功！
echo ========================================
echo.
echo 生成的文件位置: dist\
echo.
if exist "dist\SimpleERP-Setup-1.0.0.exe" (
    echo ✓ 安装版: SimpleERP-Setup-1.0.0.exe
)
if exist "dist\SimpleERP-Portable-1.0.0.exe" (
    echo ✓ 便携版: SimpleERP-Portable-1.0.0.exe
)
echo.
echo 注意：
echo 1. 生成的程序可能被杀毒软件误报，这是正常现象
echo 2. 使用前请将程序添加到杀毒软件白名单
echo 3. 或者临时关闭杀毒软件后运行
echo.
echo 按任意键打开 dist 文件夹...
pause >nul
explorer dist
