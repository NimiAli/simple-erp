# 打包故障排除指南

## ⚠️ 常见错误及解决方案

### 错误1：app-builder.exe 无法执行

**完整错误信息：**
```
ERR_ELECTRON_BUILDER_CANNOT_EXECUTE
C:\...\app-builder.exe process failed
Exit code: 1
```

**原因：**
- 杀毒软件或 Windows Defender 拦截
- 权限不足
- 文件损坏

**解决方案：**

#### 方法1：临时关闭杀毒软件（推荐）

1. **关闭 Windows Defender 实时保护：**
   - 打开"Windows 安全中心"
   - 点击"病毒和威胁防护"
   - 点击"管理设置"
   - 关闭"实时保护"（临时）
   
2. **关闭第三方杀毒软件：**
   - 360、火绒、腾讯管家等
   - 临时退出或暂停保护

3. **重新执行打包：**
   ```bash
   npm run build:win
   ```

4. **打包完成后记得重新开启保护**

#### 方法2：添加白名单

将以下目录添加到杀毒软件白名单：
```
C:\Users\你的用户名\Downloads\simple-erp\simple-erp\node_modules\app-builder-bin\
```

**Windows Defender 添加排除项：**
1. 打开"Windows 安全中心"
2. 病毒和威胁防护 → 管理设置
3. 滚动到"排除项"
4. 添加排除项 → 文件夹
5. 选择上述 `app-builder-bin` 目录

#### 方法3：管理员身份运行

1. 以管理员身份打开命令提示符或 PowerShell
2. 切换到项目目录
3. 执行打包命令

```powershell
# 以管理员身份运行
cd C:\Users\你的用户名\Downloads\simple-erp\simple-erp
npm run build:win
```

#### 方法4：清理重新安装

```bash
# 1. 删除 node_modules
rmdir /s /q node_modules

# 2. 删除 package-lock.json
del package-lock.json

# 3. 清理 npm 缓存
npm cache clean --force

# 4. 重新安装
npm install

# 5. 重新打包
npm run build:win
```

### 错误2：下载 Electron 失败

**错误信息：**
```
Error: connect ETIMEDOUT
或
Error: socket hang up
```

**原因：**
- 网络问题
- 无法访问 GitHub

**解决方案：**

#### 设置国内镜像

创建或编辑 `.npmrc` 文件（在项目根目录）：

```
registry=https://registry.npmmirror.com/
electron_mirror=https://npmmirror.com/mirrors/electron/
electron_builder_binaries_mirror=https://npmmirror.com/mirrors/electron-builder-binaries/
```

或使用命令设置：

```bash
npm config set registry https://registry.npmmirror.com
npm config set electron_mirror https://npmmirror.com/mirrors/electron/
npm config set electron_builder_binaries_mirror https://npmmirror.com/mirrors/electron-builder-binaries/
```

然后重新安装：

```bash
npm install
npm run build:win
```

### 错误3：磁盘空间不足

**错误信息：**
```
ENOSPC: no space left on device
```

**解决方案：**
- 清理磁盘空间（至少需要 2GB 空闲空间）
- 打包过程会生成临时文件，确保有足够空间

### 错误4：路径过长

**错误信息：**
```
ENAMETOOLONG
```

**解决方案：**
- 将项目移到更短的路径
- 例如：从 `C:\Users\用户名\Documents\项目\...` 移到 `C:\simple-erp\`

### 错误5：权限问题

**错误信息：**
```
EPERM: operation not permitted
或
EACCES: permission denied
```

**解决方案：**

1. **关闭占用文件的程序**
   - 关闭所有编辑器（VSCode、Sublime等）
   - 关闭文件资源管理器中的相关窗口

2. **以管理员身份运行**
   - 右键点击 `build-win.bat`
   - 选择"以管理员身份运行"

3. **修改文件夹权限**
   - 右键点击项目文件夹
   - 属性 → 安全 → 编辑
   - 给当前用户完全控制权限

## 🔍 验证打包环境

运行以下命令检查环境：

```bash
# 检查 Node.js 版本（需要 >= 16）
node --version

# 检查 npm 版本
npm --version

# 检查 electron-builder 是否安装
npx electron-builder --version

# 检查磁盘空间
dir C:\
```

## 🛡️ 防止杀毒软件误报

打包后的程序可能被杀毒软件误报为病毒，这是正常现象（未签名的程序）。

**解决方案：**

### 方法1：添加信任（推荐）
- 将生成的 `.exe` 文件添加到杀毒软件白名单
- 告知用户这是正常的未签名程序

### 方法2：代码签名（专业方案）

购买代码签名证书（约 ¥2000-5000/年）：

```json
// package.json
"win": {
  "certificateFile": "path/to/certificate.pfx",
  "certificatePassword": "your-password",
  "signingHashAlgorithms": ["sha256"]
}
```

### 方法3：VirusTotal 扫描

上传到 https://www.virustotal.com 证明无毒：
- 上传生成的 `.exe` 文件
- 获取扫描报告链接
- 分享给用户查看

## 📋 完整的打包检查清单

打包前检查：
- [ ] Node.js 版本 >= 16
- [ ] 已安装所有依赖（`npm install`）
- [ ] 磁盘空闲空间 >= 2GB
- [ ] 关闭杀毒软件实时保护
- [ ] 关闭所有编辑器和文件资源管理器
- [ ] 网络连接正常

打包中：
- [ ] 不要操作项目文件夹
- [ ] 耐心等待（首次约5-10分钟）
- [ ] 观察命令行输出，有错误立即停止

打包后：
- [ ] 检查 `dist` 目录是否有生成的文件
- [ ] 测试安装版是否能正常安装
- [ ] 测试便携版是否能直接运行
- [ ] 如被杀毒软件拦截，添加信任

## 🔧 逐步排查流程

如果打包失败，按以下顺序排查：

1. **查看错误信息**
   - 仔细阅读红色错误文本
   - 确定是哪一步失败

2. **检查网络**
   ```bash
   ping github.com
   ping registry.npmmirror.com
   ```

3. **检查权限**
   ```bash
   # 尝试在项目目录创建文件
   echo test > test.txt
   del test.txt
   ```

4. **检查杀毒软件**
   - 查看杀毒软件拦截日志
   - 临时关闭后重试

5. **清理重装**
   ```bash
   rmdir /s /q node_modules
   rmdir /s /q dist
   npm cache clean --force
   npm install
   ```

6. **换个位置**
   - 将项目复制到 `C:\temp\simple-erp\`
   - 在新位置重试

## 💬 获取帮助

如果以上方法都无效：

1. **查看详细日志**
   ```bash
   set DEBUG=electron-builder
   npm run build:win
   ```

2. **保存错误信息**
   - 完整复制错误日志
   - 包括环境信息（OS版本、Node版本）

3. **常见问题搜索**
   - 搜索 electron-builder GitHub Issues
   - 搜索具体的错误信息

## 🎯 最简打包方案

如果实在打包失败，使用最简方案：

```bash
# 不打包，直接运行
npm start

# 或者使用开发模式
npm run dev
```

然后：
1. 将整个项目文件夹压缩成 zip
2. 告知用户解压后运行 `npm install` 和 `npm start`
3. 或者提供已安装好依赖的完整文件夹

## 📱 联系支持

如需进一步帮助，请提供：
- 操作系统版本
- Node.js 版本
- 完整错误日志
- 已尝试的解决方法
