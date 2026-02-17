# 打包说明

## 📦 打包成可执行文件

### 前置要求

确保已安装 `electron-builder`（已包含在 devDependencies 中）：
```bash
npm install
```

### 打包命令

#### Windows 打包
```bash
npm run build:win
```

生成文件位置：`dist/`
- `SimpleERP-Setup-1.0.0.exe` - 安装版（带安装向导）
- `SimpleERP-Portable-1.0.0.exe` - 便携版（免安装，双击运行）

#### macOS 打包
```bash
npm run build:mac
```

生成文件：
- `SimpleERP-1.0.0.dmg` - DMG 安装包
- `SimpleERP-1.0.0-mac.zip` - ZIP 压缩包

#### Linux 打包
```bash
npm run build:linux
```

生成文件：
- `SimpleERP-1.0.0.AppImage` - AppImage 格式
- `SimpleERP-1.0.0.deb` - Debian 安装包

#### 全平台打包
```bash
npm run build
```

## 🖼️ 应用图标

### 准备图标文件

在项目根目录创建 `build` 文件夹，并放入对应的图标文件：

```
build/
├── icon.ico      # Windows 图标（256x256）
├── icon.icns     # macOS 图标
└── icon.png      # Linux 图标（512x512）
```

### 生成图标文件

#### 方式1：在线生成
1. 访问 https://www.icoconverter.com/
2. 上传一张 PNG 图片（建议 512x512 或更大）
3. 选择生成 ICO、ICNS 格式

#### 方式2：使用工具
```bash
# 安装 electron-icon-builder
npm install -g electron-icon-builder

# 从 PNG 生成所有格式
electron-icon-builder --input=./icon.png --output=./build
```

### 如果没有图标

打包时会使用 Electron 默认图标，不影响功能。

## ⚙️ 打包配置说明

### productName
- 设置为 `SimpleERP`（英文）避免中文路径问题
- 快捷方式名称通过 `shortcutName` 设置为中文

### 输出文件
- 安装版：`SimpleERP-Setup-{version}.exe`
- 便携版：`SimpleERP-Portable-{version}.exe`

### NSIS 安装选项
```json
"nsis": {
  "oneClick": false,                           // 允许用户选择安装路径
  "allowToChangeInstallationDirectory": true,  // 可更改安装目录
  "createDesktopShortcut": true,               // 创建桌面快捷方式
  "createStartMenuShortcut": true,             // 创建开始菜单快捷方式
  "shortcutName": "订单管理系统"                // 快捷方式中文名称
}
```

## 🚀 便携版使用

便携版特点：
- ✅ 无需安装，双击即用
- ✅ 数据存储在程序目录
- ✅ 可放在U盘使用
- ✅ 方便携带和备份

使用方法：
1. 下载 `SimpleERP-Portable-1.0.0.exe`
2. 放在任意文件夹
3. 双击运行
4. 数据自动保存在同目录的 `data` 文件夹

## 📝 打包注意事项

### 1. 清理旧版本
```bash
# 删除旧的打包文件
rm -rf dist

# 重新打包
npm run build:win
```

### 2. Node Modules
打包时会自动包含 `sql.js`，其他 node_modules 不会打包。

### 3. 配置文件
`config.json` 会被打包进 `resources` 目录，首次运行时自动复制到用户数据目录。

### 4. 文件大小
打包后的文件大小约：
- Windows: ~100-150MB
- macOS: ~150-200MB
- Linux: ~100-150MB

### 5. 代码签名（可选）

如果需要代码签名（避免 Windows 安全警告）：

```json
"win": {
  "certificateFile": "path/to/certificate.pfx",
  "certificatePassword": "password"
}
```

## 🐛 常见问题

### 问题1：打包报错 ENOENT

**原因**：中文 productName 导致

**解决**：已修改为英文 `SimpleERP`

### 问题2：打包很慢

**原因**：首次打包需下载 Electron 二进制文件

**解决**：耐心等待，后续打包会快很多

### 问题3：图标不显示

**原因**：未提供图标文件

**解决**：在 `build` 目录放入图标文件，或使用默认图标

### 问题4：杀毒软件报警

**原因**：未签名的可执行文件可能被误报

**解决**：
- 添加到白名单
- 或购买代码签名证书进行签名

### 问题5：打包后无法运行

**原因**：依赖的 native 模块不兼容

**解决**：`sql.js` 是纯 JS 实现，不会有这个问题

## 📊 打包后的文件结构

### 安装版安装后
```
C:\Program Files\SimpleERP\
├── SimpleERP.exe
├── resources\
│   ├── app.asar          (应用代码)
│   └── config.json       (默认配置)
└── ...

用户数据目录：
C:\Users\用户名\AppData\Roaming\simple-erp\
├── config.json           (用户配置)
├── erp.db               (数据库)
└── customers\           (客户文件夹)
```

### 便携版
```
SimpleERP-Portable-1.0.0.exe
运行后自动创建：
data\
├── config.json
├── erp.db
└── customers\
```

## 🎯 发布清单

打包发布前检查：
- [ ] 更新版本号（package.json）
- [ ] 测试所有功能
- [ ] 准备图标文件
- [ ] 清理旧的 dist 目录
- [ ] 执行打包命令
- [ ] 测试打包后的程序
- [ ] 准备发布说明

## 📮 分发方式

### 方式1：直接分发
- 将 `.exe` 文件上传到网盘
- 提供下载链接

### 方式2：GitHub Release
```bash
# 创建 release 并上传文件
gh release create v1.0.0 dist/*.exe
```

### 方式3：企业内网
- 放在内网文件服务器
- 员工直接下载使用

## 💡 优化建议

### 减小文件体积
```json
"asar": true,                    // 启用 asar 压缩
"compression": "maximum"         // 最大压缩
```

### 自动更新（进阶）
```json
"publish": {
  "provider": "github",
  "owner": "your-username",
  "repo": "simple-erp"
}
```

然后在代码中集成 `electron-updater`。
