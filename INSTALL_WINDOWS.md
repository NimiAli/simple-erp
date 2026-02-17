# Windows 安装说明

## 快速开始

1. **删除旧的 node_modules**（如果存在）
   ```
   rmdir /s /q node_modules
   del package-lock.json
   ```

2. **安装依赖**
   ```
   npm install
   ```

3. **运行程序**
   ```
   npm start
   ```

## 关于 sql.js

本项目已经从 `better-sqlite3` 切换到 `sql.js`，后者是纯 JavaScript 实现，不需要编译 C++ 模块，因此：

✅ 无需安装 Visual Studio 或构建工具
✅ 无需编译原生模块
✅ 跨平台更容易
✅ 安装更快

## 常见问题

### 1. npm install 很慢？

可以使用国内镜像：
```
npm config set registry https://registry.npmmirror.com
npm install
```

### 2. Electron 下载失败？

设置 Electron 镜像：
```
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
npm install
```

或直接在安装时指定：
```
npm install --registry=https://registry.npmmirror.com
```

### 3. 权限问题？

以管理员身份运行 PowerShell 或命令提示符。

### 4. 防火墙/杀毒软件拦截？

临时关闭防火墙或将 npm、node.exe 添加到白名单。

## 数据库文件位置

Windows: `C:\Users\你的用户名\AppData\Roaming\simple-erp\erp.db`

可以手动备份这个文件来保存数据。

## 完整卸载重装

如果遇到问题，可以完全重装：

```
# 1. 删除所有依赖
rmdir /s /q node_modules
del package-lock.json

# 2. 清除 npm 缓存
npm cache clean --force

# 3. 重新安装
npm install

# 4. 运行
npm start
```
